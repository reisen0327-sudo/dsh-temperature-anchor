/**
 * The one answer to "does this request get a temperature, and which one".
 *
 * Kept free of schema libraries so both halves of the plugin and its tests can
 * import it directly.
 *
 * @module dsh-temperature-anchor/decide
 */
import { classify } from './classify.js'

function none(reason) {
  return {
    applied: false,
    status: 'none',
    reason,
    band: null,
    category: null,
    temperature: null,
    top: 0,
    second: 0,
  }
}

/**
 * Turn one anchored first turn into the decision for the current request.
 *
 * A `false` answer is as meaningful as a `true` one: the caller must then
 * REMOVE `temperature` from the proposal rather than pass it through, because
 * the proposal carries the previous step's value.
 *
 * @param anchor - the projection state for the Session (`{ text, seq, origin }`).
 * @param config - normalized config.
 * @param route - the provider and model the proposal resolved to, when known.
 * @returns the decision, including the reason when nothing is applied.
 */
export function decide(anchor, config, route) {
  if (!config.enabled) return none('disabled')
  if (anchor === null || anchor === undefined || anchor.seq < 0) return none('no-anchor')
  if (anchor.origin === 'subagent' && !config.applyToSubagents) return none('subagent')
  if (route !== undefined && config.allowModels.length > 0) {
    const key = `${route.provider}/${route.model}`
    if (!config.allowModels.includes(key)) return none('route')
  }
  const result = classify(anchor.text, config)
  if (!result.anchored) return { ...none(result.reason), top: result.top, second: result.second }
  return {
    applied: true,
    status: 'anchored',
    reason: result.reason,
    band: result.band,
    category: result.category,
    temperature: config.temperatures[result.band],
    top: result.top,
    second: result.second,
  }
}
