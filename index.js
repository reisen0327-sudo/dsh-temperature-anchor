/**
 * Host half of the temperature-anchor plugin.
 *
 * `agent/request` is the only place a plugin may rewrite the sampling proposal:
 * the loop hands its listeners a deep-frozen seed (the previous request header's
 * config) and sends whatever comes back to `llm.prepareCall`. Two consequences
 * drive this file:
 *
 *   1. the returned object must be NEW — the seed is frozen, so editing it in
 *      place throws (and silently keeps the old value where it does not);
 *   2. when this plugin does not control the request it must DELETE
 *      `temperature` instead of passing it through, because the seed is the
 *      previous step's config and would otherwise keep the old value forever.
 *
 * The anchor normally comes from the session projection. The FIRST request is
 * the exception: the loop calls `agent/request` before it commits this turn's
 * `user/message`, so the projection still reads an empty log. `agent/pre-step`
 * runs earlier and already carries the admitted messages, so the first turn is
 * captured there and used as the anchor until the projection catches up. Both
 * paths agree afterwards, because they read the same text.
 *
 * @module @local/dsh-temperature-anchor
 */
import { appendFileSync } from 'node:fs'
import { Config, normalize } from './src/config.js'
import { createAnchorProjection } from './src/anchor.js'
import { decide } from './src/decide.js'

export const name = 'temperature-anchor'
export const inject = ['sessionProjections']
export { Config }

/** Text of the first user message in a pre-step payload. */
function firstUserText(messages) {
  if (!Array.isArray(messages)) return ''
  for (const message of messages) {
    if (message === null || typeof message !== 'object' || message.role !== 'user') continue
    const content = message.content
    if (!Array.isArray(content)) continue
    const parts = []
    for (const block of content) {
      if (block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
        parts.push(block.text)
      }
    }
    const text = parts.join('\n').trim()
    if (text !== '') return text
  }
  return ''
}

export async function apply(ctx, config) {
  const resolved = normalize(config)
  const getConfig = () => resolved

  function trace(entry) {
    const path = getConfig().debugLogPath
    if (path === '') return
    try {
      appendFileSync(path, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`)
    } catch {
      // A diagnostic log must never break a request.
    }
  }

  const handle = await ctx.sessionProjections.register(createAnchorProjection(getConfig))
  trace({ phase: 'activate', projection: handle === undefined ? 'missing' : 'registered' })

  // Per-agent resources, keyed by Session id so `agent/disposed` can drop them.
  const listeners = new Map()
  // First-turn text captured before the loop commits it to the log.
  const pending = new Map()

  ctx.effect(() => () => {
    for (const dispose of listeners.values()) dispose()
    listeners.clear()
    pending.clear()
  })

  ctx.on('agent/created', ({ agent, source }) => {
    const sessionId = agent.session.id

    const disposePreStep = agent.ctx.effect(() =>
      agent.ctx.on('agent/pre-step', async (payload, next) => {
        const decision = await next()
        if (pending.has(sessionId)) return decision
        try {
          const state = handle.stateOf(agent.session)
          if (state !== undefined && state.seq >= 0) return decision
          const text = firstUserText(payload?.messages)
          if (text === '') return decision
          pending.set(sessionId, { text, origin: state?.origin ?? 'root' })
          trace({ phase: 'capture', sessionId, chars: text.length })
        } catch {
          // Capturing is best effort; the projection still covers later steps.
        }
        return decision
      }),
    )

    const disposeRequest = agent.ctx.effect(() =>
      agent.ctx.on('agent/request', async (_payload, next) => {
        const proposal = await next()
        // Never mutate `proposal`: it is deep-frozen on purpose.
        const output = { ...proposal }
        let anchor
        let source = 'none'
        let decision
        try {
          anchor = handle.stateOf(agent.session)
          if (anchor !== undefined && anchor.seq >= 0) {
            source = 'projection'
          } else {
            const captured = pending.get(sessionId)
            if (captured !== undefined) {
              anchor = { text: captured.text, seq: 0, origin: captured.origin }
              source = 'pending'
            }
          }
          decision = decide(anchor, getConfig(), {
            provider: output.provider,
            model: output.model,
          })
        } catch (error) {
          ctx.logger?.warn?.(`temperature-anchor: decision failed, clearing temperature (${String(error)})`)
          decision = { applied: false, reason: 'error' }
        }
        if (!decision.applied) {
          // The proposal may carry the previous step's temperature; drop it so
          // the value cannot follow the session.
          delete output.temperature
          trace({
            phase: 'request',
            sessionId,
            applied: false,
            reason: decision.reason,
            anchorSource: source,
            origin: anchor?.origin,
            anchorSeq: anchor?.seq,
            seedTemperature: proposal.temperature,
            outputTemperature: output.temperature,
          })
          return output
        }
        trace({
          phase: 'request',
          sessionId,
          applied: true,
          reason: decision.reason,
          band: decision.band,
          category: decision.category,
          anchorSource: source,
          origin: anchor?.origin,
          anchorSeq: anchor?.seq,
          seedTemperature: proposal.temperature,
          outputTemperature: decision.temperature,
        })
        return { ...output, temperature: decision.temperature }
      }),
    )

    listeners.set(sessionId, () => {
      disposePreStep()
      disposeRequest()
    })
    trace({ phase: 'agent/created', sessionId, source })
  })

  ctx.on('agent/disposed', ({ agent }) => {
    const sessionId = agent.session.id
    pending.delete(sessionId)
    const dispose = listeners.get(sessionId)
    if (dispose === undefined) return
    listeners.delete(sessionId)
    try {
      dispose()
    } catch (error) {
      ctx.logger?.warn?.(`temperature-anchor: disposing listeners failed (${String(error)})`)
    }
  })
}
