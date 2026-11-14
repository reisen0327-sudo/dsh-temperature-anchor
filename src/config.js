/**
 * The plugin's user-facing Config schema.
 *
 * Cordis validates every row config against this schema, and the settings
 * service projects it into the Settings form, so the patch layer is the only
 * place these values live. Nothing here is per-session state.
 *
 * @module dsh-temperature-anchor/config
 */
import z from '@deepseek-ai/schemastery'
import { DEFAULTS } from './settings.js'

export { DEFAULTS, normalize } from './settings.js'

export const Config = z.object({
  enabled: z.boolean().default(DEFAULTS.enabled).description(
    'Turn the plugin on or off. Off removes any temperature this plugin would inject.',
  ),
  applyToSubagents: z.boolean().default(DEFAULTS.applyToSubagents).description(
    'Anchor subagent sessions too. Off leaves subagent requests untouched.',
  ),
  minConfidence: z.number().default(DEFAULTS.minConfidence).description(
    'Minimum first-turn evidence score (3 = one strong signal) required to anchor a band.',
  ),
  temperatureLow: z.number().default(DEFAULTS.temperatureLow).description(
    'Determinate tasks: code, math, factual Q&A, extraction. Keep it below 0.3.',
  ),
  temperatureLowPlus: z.number().default(DEFAULTS.temperatureLowPlus).description(
    'Comment and docstring generation: still the low band, at its upper edge.',
  ),
  temperatureMid: z.number().default(DEFAULTS.temperatureMid).description(
    'Translation, technical writing, and everyday answers. Range 0.4-0.7.',
  ),
  temperatureHigh: z.number().default(DEFAULTS.temperatureHigh).description(
    'Fiction and meme copy. Above 0.7.',
  ),
  allowModels: z.array(z.string()).default(DEFAULTS.allowModels).description(
    'Restrict control to these "provider/model" routes. Empty means every route.',
  ),
  extraKeywordsLow: z.array(z.string()).default(DEFAULTS.extraKeywordsLow).description(
    'Extra strong (3-point) keywords that anchor the low band.',
  ),
  extraKeywordsLowPlus: z.array(z.string()).default(DEFAULTS.extraKeywordsLowPlus).description(
    'Extra strong (3-point) keywords that anchor the low-plus band.',
  ),
  extraKeywordsMid: z.array(z.string()).default(DEFAULTS.extraKeywordsMid).description(
    'Extra strong (3-point) keywords that anchor the mid band.',
  ),
  extraKeywordsHigh: z.array(z.string()).default(DEFAULTS.extraKeywordsHigh).description(
    'Extra strong (3-point) keywords that anchor the high band.',
  ),
  muteKeywords: z.array(z.string()).default(DEFAULTS.muteKeywords).description(
    'Built-in keywords to disable, for words that misfire on your prompts.',
  ),
  showWhenInactive: z.boolean().default(DEFAULTS.showWhenInactive).description(
    'Show a muted "T -" badge in sessions this plugin does not control.',
  ),
  debugLogPath: z.string().default(DEFAULTS.debugLogPath).description(
    'Absolute path of a JSONL diagnostic log. Empty disables it; use it to inspect what each request decided.',
  ),
})
