/**
 * Dependency-free settings shape: defaults, normalization, and clamping.
 *
 * Kept apart from `./config.js` so the pure decision path (and its tests) never
 * needs to load a schema library.
 *
 * @module dsh-temperature-anchor/settings
 */

/** Default values, also applied when a user config omits a field. */
export const DEFAULTS = Object.freeze({
  enabled: true,
  applyToSubagents: false,
  minConfidence: 3,
  temperatureLow: 0.2,
  temperatureLowPlus: 0.25,
  temperatureMid: 0.55,
  temperatureHigh: 0.9,
  allowModels: [],
  extraKeywordsLow: [],
  extraKeywordsLowPlus: [],
  extraKeywordsMid: [],
  extraKeywordsHigh: [],
  muteKeywords: [],
  showWhenInactive: true,
  debugLogPath: '',
})

const BAND_KEYS = Object.freeze({
  low: 'temperatureLow',
  lowPlus: 'temperatureLowPlus',
  mid: 'temperatureMid',
  high: 'temperatureHigh',
})

function clampTemperature(value, fallback) {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return Math.min(2, Math.max(0, n))
}

function stringList(value) {
  if (!Array.isArray(value)) return Object.freeze([])
  const out = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (trimmed !== '') out.push(trimmed)
  }
  return Object.freeze(out)
}

function flag(value, fallback) {
  return value === undefined ? fallback : Boolean(value)
}

/**
 * Merge a user config over the defaults and clamp it into a usable shape.
 * The loader validates the row first; this keeps direct construction safe too.
 * @param config - the row config, possibly partial or absent.
 * @returns a complete, deeply frozen config object.
 */
export function normalize(config) {
  const input = config !== null && typeof config === 'object' ? config : {}
  const temperatures = {}
  for (const [band, key] of Object.entries(BAND_KEYS)) {
    temperatures[band] = clampTemperature(input[key], DEFAULTS[key])
  }
  const minConfidence =
    typeof input.minConfidence === 'number' && Number.isFinite(input.minConfidence)
      ? Math.max(1, Math.floor(input.minConfidence))
      : DEFAULTS.minConfidence
  return Object.freeze({
    enabled: flag(input.enabled, DEFAULTS.enabled),
    applyToSubagents: flag(input.applyToSubagents, DEFAULTS.applyToSubagents),
    showWhenInactive: flag(input.showWhenInactive, DEFAULTS.showWhenInactive),
    minConfidence,
    temperatures: Object.freeze(temperatures),
    allowModels: stringList(input.allowModels),
    extraKeywords: Object.freeze({
      low: stringList(input.extraKeywordsLow),
      lowPlus: stringList(input.extraKeywordsLowPlus),
      mid: stringList(input.extraKeywordsMid),
      high: stringList(input.extraKeywordsHigh),
    }),
    muteKeywords: stringList(input.muteKeywords),
    debugLogPath: typeof input.debugLogPath === 'string' ? input.debugLogPath : DEFAULTS.debugLogPath,
  })
}
