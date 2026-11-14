/**
 * The Session anchor as a session projection.
 *
 * The anchor is a *derived* fact, never a stored setting. This unit folds the
 * committed session log and keeps the text of the first user message; the
 * decision itself comes from `decide()`, so the temperature injected into the
 * request and the temperature shown in the header cannot disagree.
 *
 * @module dsh-temperature-anchor/anchor
 */
import { z } from 'zod'
import { decide } from './decide.js'

/** Projection key. The Client half reads the same literal through `useProjection`. */
export const ANCHOR_KEY = 'temperatureAnchor'

const stateSchema = z.object({
  text: z.string(),
  seq: z.number(),
  origin: z.string(),
})

const viewSchema = z.object({
  status: z.string(),
  band: z.string().nullable(),
  category: z.string().nullable(),
  temperature: z.number().nullable(),
  top: z.number(),
  second: z.number(),
})

function textOf(message) {
  const content = message !== null && typeof message === 'object' ? message.content : undefined
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
      parts.push(block.text)
    }
  }
  return parts.join('\n').trim()
}

/**
 * Build the projection definition that remembers the first user turn.
 *
 * `apply` returns the same state reference for every event it ignores, and the
 * wire view memoizes on state identity, so an unchanged anchor costs nothing.
 *
 * @param getConfig - reads the live normalized config.
 * @returns a ProjectionDefinition ready for `ctx.sessionProjections.register`.
 */
export function createAnchorProjection(getConfig) {
  let lastState = null
  let lastView = null

  function viewOf(state) {
    const decision = decide(state, getConfig())
    return {
      status: decision.status,
      band: decision.band,
      category: decision.category,
      temperature: decision.temperature,
      top: decision.top,
      second: decision.second,
    }
  }

  return {
    key: ANCHOR_KEY,
    stateSchema,
    stateVersion: 1,
    init(header) {
      const origin =
        header !== null && typeof header === 'object' && header.origin === 'subagent' ? 'subagent' : 'root'
      return { text: '', seq: -1, origin }
    },
    apply(state, event) {
      if (state.seq >= 0) return state
      if (event === null || typeof event !== 'object' || event.type !== 'user/message') return state
      return { text: textOf(event.data), seq: event.seq, origin: state.origin }
    },
    wire: {
      viewSchema,
      view(state) {
        if (state === lastState) return lastView
        let next
        try {
          next = viewOf(state)
        } catch {
          next = { status: 'none', band: null, category: null, temperature: null, top: 0, second: 0 }
        }
        lastState = state
        lastView = next
        return next
      },
    },
  }
}
