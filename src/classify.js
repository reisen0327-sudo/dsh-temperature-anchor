/**
 * Deterministic first-turn task classifier.
 *
 * The only input is the text of a Session's first user message. The output is a
 * band plus the evidence score that produced it, so the same message always
 * yields the same temperature — no clock, no I/O, no model call, and therefore
 * nothing that can drift between the logged decision and a replay.
 *
 * Four cleaning passes run before scoring, because the first message is raw
 * user prose:
 *   1. fenced code and block quotes are removed from the *instruction* text
 *      (they are counted as structure instead), so a pasted document cannot
 *      outvote the sentence that asks for something;
 *   2. URLs and @-references are removed;
 *   3. a keyword inside negation ("别写小说") scores nothing;
 *   4. a keyword inside quotes ("'小说' 这个词") scores nothing.
 *
 * A message whose instruction text is empty after cleaning is a pure paste:
 * it has no task to anchor, so it returns no anchor at all.
 *
 * @module dsh-temperature-anchor/classify
 */

/** Band of every category. `lowPlus` is the upper edge of the low band. */
export const CATEGORY_BAND = Object.freeze({
  code: 'low',
  math: 'low',
  fact: 'low',
  extract: 'low',
  codeDoc: 'lowPlus',
  translate: 'mid',
  techWrite: 'mid',
  chat: 'mid',
  creative: 'high',
  extraLow: 'low',
  extraLowPlus: 'lowPlus',
  extraMid: 'mid',
  extraHigh: 'high',
})

/** Lower rank wins a cross-band tie (the user's "tie goes to the lower band"). */
const BAND_RANK = Object.freeze({ low: 0, lowPlus: 1, mid: 2, high: 3 })

/**
 * Built-in evidence table: `[weight, category, needle]`.
 * Weight 3 = strong, 2 = medium. Matching is plain substring, case-insensitive.
 * Kept deliberately small (~44 rows); users extend it from `extraKeywords*`.
 */
export const CORE_SIGNALS = Object.freeze([
  // Determinate code work.
  [3, 'code', '报错'],
  [3, 'code', '重构'],
  [3, 'code', '实现'],
  [3, 'code', '单元测试'],
  [2, 'code', '函数'],
  [2, 'code', '编译'],
  [2, 'code', 'bug'],
  [3, 'code', 'refactor'],
  [3, 'code', 'implement'],
  [2, 'code', 'stack trace'],
  [3, 'code', 'unit test'],
  // Math derivation.
  [3, 'math', '证明'],
  [3, 'math', '推导'],
  [2, 'math', '公式'],
  [2, 'math', '矩阵'],
  // Factual questions.
  [3, 'fact', '是什么'],
  [3, 'fact', '为什么'],
  [3, 'fact', '解释'],
  [3, 'fact', 'explain'],
  [2, 'fact', '原理'],
  [3, 'fact', '查一下'],
  // Extraction and classification.
  [3, 'extract', '提取'],
  [3, 'extract', '分类'],
  [3, 'extract', '整理成表'],
  [3, 'extract', 'extract'],
  [2, 'extract', '逐条列出'],
  // Code comments and docstrings: low band, upper edge.
  [3, 'codeDoc', '注释'],
  [3, 'codeDoc', '文档字符串'],
  [3, 'codeDoc', 'docstring'],
  // Translation.
  [3, 'translate', '翻译'],
  [3, 'translate', '译成'],
  [3, 'translate', 'translate'],
  // Technical and formal writing.
  [3, 'techWrite', '写一篇'],
  [3, 'techWrite', '润色'],
  [2, 'techWrite', '总结'],
  [2, 'techWrite', '周报'],
  [2, 'techWrite', '邮件'],
  // Everyday answers.
  [2, 'chat', '怎么样'],
  [2, 'chat', '有什么建议'],
  [3, 'chat', '推荐'],
  // Fiction and meme copy.
  [3, 'creative', '小说'],
  [3, 'creative', '故事'],
  [3, 'creative', '段子'],
  [3, 'creative', '梗'],
  [3, 'creative', '起名'],
  [2, 'creative', '诗'],
])

/**
 * Phrase-level corrections for words whose literal match points at the wrong
 * band. Applied after scoring, before band selection.
 */
const EXCEPTION_RULES = Object.freeze([
  { pattern: /用户故事|需求拆解|验收标准|敏捷开发/, adjust: { creative: -9, extract: 3 } },
  { pattern: /梗概|梗图/, adjust: { creative: -9 } },
])

/** Negation words that void a following keyword inside the same clause. */
const NEGATION = /(?:不要|不用|不需要|无需|并非|不是|别|勿)(?:写|做|搞|弄|要|想|给|生成|创作|来|看|出)?\s*$/

const QUOTE_PAIRS = { '“': '”', '「': '」', '《': '》', '"': '"', '\u2018': '\u2019' }

/**
 * Strip pasted material out of the instruction text and count code fences.
 * @param text - the raw first user message.
 * @returns the instruction text and the number of fenced blocks it contained.
 */
export function prepare(text) {
  let fences = 0
  let instruction = String(text ?? '')
  instruction = instruction.replace(/```[\s\S]*?```/g, () => {
    fences += 1
    return ' '
  })
  instruction = instruction.replace(/```[\s\S]*$/g, () => {
    fences += 1
    return ' '
  })
  instruction = instruction.replace(/^\s*>.*$/gm, ' ')
  instruction = instruction.replace(/https?:\/\/\S+/g, ' ')
  instruction = instruction.replace(/@[\w./\\-]+/g, ' ')
  return { instruction, fences }
}

function quoteRanges(text) {
  const ranges = []
  const stack = []
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    const open = stack[stack.length - 1]
    if (open !== undefined && QUOTE_PAIRS[open.ch] === ch) {
      stack.pop()
      ranges.push([open.i, i + 1])
      continue
    }
    if (QUOTE_PAIRS[ch] !== undefined) stack.push({ ch, i })
  }
  return ranges
}

function insideRanges(ranges, start, end) {
  for (const [from, to] of ranges) {
    if (start >= from && end <= to) return true
  }
  return false
}

function isNegated(prefix) {
  const match = NEGATION.exec(prefix)
  if (match === null) return false
  if (match[1] !== '别') return true
  // "特别 / 分别 / 级别 / 道别 / 告别 / 识别" contain 别 but negate nothing.
  return !/[特分级道告识别性]$/.test(prefix.slice(0, match.index))
}

function findHits(text, needle) {
  const hits = []
  let index = text.indexOf(needle)
  while (index >= 0) {
    hits.push(index)
    index = text.indexOf(needle, index + needle.length)
  }
  return hits
}

function addScore(scores, category, weight) {
  scores[category] = (scores[category] ?? 0) + weight
}

function collectSignals(config) {
  const muted = new Set(config.muteKeywords)
  const rows = []
  for (const [weight, category, needle] of CORE_SIGNALS) {
    if (muted.has(needle)) continue
    rows.push([weight, category, needle])
  }
  for (const [band, words] of Object.entries(config.extraKeywords)) {
    const category = `extra${band.charAt(0).toUpperCase()}${band.slice(1)}`
    for (const word of words) rows.push([3, category, word.toLowerCase()])
  }
  return rows
}

/**
 * Score one instruction text against the evidence table.
 * @param text - the cleaned instruction text.
 * @param config - normalized config.
 * @returns per-category scores.
 */
export function scoreText(text, config) {
  const scores = {}
  const haystack = text.toLowerCase()
  const quotes = quoteRanges(haystack)
  for (const [weight, category, needle] of collectSignals(config)) {
    for (const hit of findHits(haystack, needle)) {
      const end = hit + needle.length
      if (insideRanges(quotes, hit, end)) continue
      if (isNegated(haystack.slice(Math.max(0, hit - 10), hit))) continue
      addScore(scores, category, weight)
    }
  }
  for (const rule of EXCEPTION_RULES) {
    if (!rule.pattern.test(haystack)) continue
    for (const [category, delta] of Object.entries(rule.adjust)) addScore(scores, category, delta)
  }
  return scores
}

/**
 * Pick the winning band from per-category scores.
 * A tie at the top score across different bands goes to the lower band.
 * @param scores - per-category scores.
 * @param minConfidence - the minimum winning score that anchors a band.
 * @returns the winning category and band, or a reason nothing was anchored.
 */
export function pickWinner(scores, minConfidence) {
  const entries = Object.entries(scores).filter(([, score]) => score > 0)
  if (entries.length === 0) return { anchored: false, reason: 'no-signal', top: 0, second: 0 }
  entries.sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1]
    return BAND_RANK[CATEGORY_BAND[a[0]]] - BAND_RANK[CATEGORY_BAND[b[0]]]
  })
  const [category, top] = entries[0]
  const second = entries.length > 1 ? entries[1][1] : 0
  if (top < minConfidence) return { anchored: false, reason: 'low-confidence', top, second }
  return {
    anchored: true,
    reason: 'anchored',
    category,
    band: CATEGORY_BAND[category],
    top,
    second,
  }
}

/**
 * Classify a first user message.
 * @param text - the raw first user message text.
 * @param config - normalized config.
 * @returns the anchor decision for this message, without a temperature.
 */
export function classify(text, config) {
  const { instruction, fences } = prepare(text)
  if (instruction.trim().length < 2) {
    return { anchored: false, reason: 'pure-paste', top: 0, second: 0, scores: {} }
  }
  const scores = scoreText(instruction, config)
  if (fences > 0) addScore(scores, 'code', 2)
  const winner = pickWinner(scores, config.minConfidence)
  return { ...winner, scores }
}
