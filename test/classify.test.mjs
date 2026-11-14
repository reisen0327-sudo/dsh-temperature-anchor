/**
 * Behavioural tests for the pure decision path.
 * Run: node --test test/
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize } from '../src/settings.js'
import { classify } from '../src/classify.js'
import { decide } from '../src/decide.js'

const config = normalize({})

function band(text) {
  const result = classify(text, config)
  return result.anchored ? result.band : `none:${result.reason}`
}

function temperature(text, overrides) {
  const cfg = overrides === undefined ? config : normalize({ ...overrides })
  return decide({ text, seq: 1, origin: 'root' }, cfg).temperature
}

test('determinate code work anchors the low band', () => {
  assert.equal(band('帮我实现一个带 LRU 的缓存类，接口要能注入时钟'), 'low')
  assert.equal(band('这个报错是什么意思：TypeError: x is undefined'), 'low')
  assert.equal(band('refactor this module so the parser has one entry point'), 'low')
})

test('math derivation anchors the low band', () => {
  assert.equal(band('证明 √2 是无理数'), 'low')
  assert.equal(band('推导一下这个矩阵的特征值'), 'low')
})

test('factual questions anchor the low band', () => {
  assert.equal(band('Python 的 GIL 是什么？'), 'low')
  assert.equal(band('解释一下 TCP 三次握手为什么需要第三次'), 'low')
})

test('extraction anchors the low band', () => {
  assert.equal(band('把这份简历里的项目经历提取成表格'), 'low')
})

test('translation and technical writing anchor the mid band', () => {
  assert.equal(band('把下面这段翻译成英文'), 'mid')
  assert.equal(band('写一篇关于 Redis 持久化的技术文档'), 'mid')
  assert.equal(band('把这封邮件润色一下'), 'mid')
})

test('comment and docstring work anchors the low-plus band', () => {
  assert.equal(band('给这段代码加注释'), 'lowPlus')
  assert.equal(band('add a docstring to this function'), 'lowPlus')
})

test('creative work anchors the high band', () => {
  assert.equal(band('帮我写一段朋友圈文案，最好有梗'), 'high')
  assert.equal(band('写一个关于时间循环的短篇小说'), 'high')
})

test('a cross-band tie goes to the lower band', () => {
  // chat 3 (推荐) ties creative 3 (小说): the lower band (mid) wins.
  assert.equal(band('推荐几本科幻小说'), 'mid')
})

test('negated keywords score nothing', () => {
  // "别写小说" is not a request for fiction.
  assert.equal(band('别写小说，只查一下 Python 的 GIL'), 'low')
})

test('quoted keywords are mentions, not intents', () => {
  assert.equal(band("'小说' 这个词的英文是什么"), 'low')
})

test('phrase exceptions correct the literal match', () => {
  assert.equal(band('帮我把这段需求拆成用户故事'), 'low')
})

test('pasted material alone is a pure paste and anchors nothing', () => {
  const pasted = '```js\nconst a = 1\n```'
  const result = classify(pasted, config)
  assert.equal(result.anchored, false)
  assert.equal(result.reason, 'pure-paste')
})

test('a pasted document does not outvote the instruction', () => {
  const message = `把下面这段翻译成英文：\n\n\`\`\`\n证明 积分 矩阵 公式 推导 报错 重构 编译\n\`\`\``
  assert.equal(band(message), 'mid')
})

test('short chatter anchors nothing', () => {
  assert.equal(band('继续'), 'none:no-signal')
  assert.equal(band('?'), 'none:pure-paste')
})

test('temperatures come from the configured bands', () => {
  assert.equal(temperature('帮我实现一个缓存类'), 0.2)
  assert.equal(temperature('给这段代码加注释'), 0.25)
  assert.equal(temperature('把下面这段翻译成英文'), 0.55)
  assert.equal(temperature('写一个关于时间循环的短篇小说'), 0.9)
})

test('temperatures are user-tunable', () => {
  assert.equal(temperature('帮我实现一个缓存类', { temperatureLow: 0.1 }), 0.1)
})

test('disabled, subagent, no-anchor, and route policies do not apply', () => {
  const anchored = { text: '帮我实现一个缓存类', seq: 1, origin: 'root' }
  assert.equal(decide(anchored, normalize({ enabled: false })).applied, false)
  assert.equal(decide({ ...anchored, origin: 'subagent' }, config).applied, false)
  assert.equal(decide({ ...anchored, origin: 'subagent' }, normalize({ applyToSubagents: true })).applied, true)
  assert.equal(decide({ text: '', seq: -1, origin: 'root' }, config).applied, false)
  const routed = normalize({ allowModels: ['deepseek-account/deepseek-flash'] })
  assert.equal(decide(anchored, routed, { provider: 'other', model: 'x' }).applied, false)
  assert.equal(decide(anchored, routed, { provider: 'deepseek-account', model: 'deepseek-flash' }).applied, true)
})

test('extra and muted keywords are honoured', () => {
  assert.equal(temperature('帮我撸一个编译器', { extraKeywordsLow: ['撸一个编译器'] }), 0.2)
  // "解释" alone anchors low; muting it leaves no signal.
  const muted = normalize({ muteKeywords: ['解释'] })
  assert.equal(classify('解释一下', muted).anchored, false)
})
