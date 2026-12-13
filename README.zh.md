# 温度锚定（Temperature Anchor）

[English](README.md) | 中文

按**每个会话的第一轮聊天内容**锚定采样 `temperature`，并在对话标题旁显示当前值。形态是 DeepSeek
Harness 组合包：Host 侧插件负责请求决策，Client 侧插件负责渲染徽标。

| 项目 | 值 |
|---|---|
| 包名 / 组合包 | `@local/dsh-temperature-anchor`（行 id `temperature-anchor`） |
| Host 入口 | `index.js`（`apply(ctx, config)`、`Config`） |
| Client 入口 | `client.js`（`window.__ModuleLoader__.load`） |
| 扩展点 | `agent/request`（waterfall）、`agent/pre-step`、`agent/created`、`sessionProjections`、`conversation.session.header.actions` |

---

## 适用范围

当前主流推理模型在开启 CoT（思维链）时都不支持同时调参：DeepSeek 端点在 thinking 模式下接受
`temperature` 但忽略其取值，另有多个推理 API 会直接拒绝或忽略该字段。因此本插件主要面向**本地评测与
消融实验**——基准测试、prompt 与解码参数扫描、温度 A/B 对比，以及其他由你掌控路由、并可以关闭推理的
运行场景；而不是日常交互式编码会话（在那类会话里，锚定的值会被发送并记录，但不会影响采样）。各供应商的
细节见[已知限制](#已知限制)。

## 兼容性

已对照 **DeepSeek Harness 0.3.0-rc.1** 源码完成核验，并声明
`engines.dsh: "^0.3.0-rc.1"`：更新的内核会接受本包，更旧的内核则以 `incompatible-version`
拒绝，而不是加载一个静默失效的插件。

对照 rc.1 源码核验，**无需改动任何运行代码**：

* **Host** —— `ctx.sessionProjections.register()` 仍返回可 await 的注册，其
  `handle.stateOf(session)` / `readerFor(session)` 读取当前状态。State Map 迁移
  （`session-state-map`、`session-data-package`）把存储移到该调用之后：注册表改为在
  `ctx.sessionData` 上注册并保留 `stateVersion` / `stateSchema` 行——本插件的定义本来就提供了
  这两项。`ProjectionDefinition` 仍是 `key`、`stateSchema`、`stateVersion`、`init`、`apply`、
  `wire.viewSchema`、`wire.view`；`init` 新增继承事件数参数，本插件忽略它。`user/message` 的
  `data` 仍是消息本身。`agent/request` 交给监听器的仍是 deepFreeze 的「上一次配置」种子，loop
  仍把返回值交给 `llm.prepareCall`，其中 `temperature` 仍是合法字段；监听器只改
  `temperature`，因此新增的 `provider` / `model` / `reasoningEffort` 断言不会被触发。
  `agent/pre-step` 仍带已准入消息；`agent/created` / `agent/disposed`、`SessionHeader.origin`、
  `agent.session.id`、`agent.ctx`、`ctx.effect`、`ctx.on` 均未变。
* **Client** —— Web 与 Desktop 客户端已运行在 React 19；本插件只用 `React.createElement`，
  被移除的 API 均不涉及。`conversation.session.header.actions` 仍是 `session` 作用域的 `list`
  插槽，标准 Session 属性仍包含 `useProjection`。`useTheme` 与响应式 / 文档 hooks 现在是
  `GlobalStandardProps` 的必需成员，由框架提供；本插件不手工构造 props，也不读取它们。
  `window.__ModuleLoader__.load` 的 factory 形式（id 等于包名）、`dsh.client` 字段
  （`platform`、`immediately`、`inject`）、`ctx.slots.inject` / `ctx.slots.register`
  （`name`、`id`、`order`）、`ctx.locale.getLocale().active`，以及徽标使用的全部主题变量
  （`--dsw-alias-border-l1`、`--dsw-alias-bg-layer-1`、`--dsw-alias-label-primary`、
  `--dsw-alias-label-secondary`、`--dsw-alias-brand-primary`）都还在。
  0.2.3-alpha.3 移除的 `conversation.session.panel.indicator` 本插件从未使用。
* **依赖** —— 0.3.0-rc.1 自带 `zod 4.6.6`、`@deepseek-ai/schemastery 3.20.0`、
  `@deepseek-ai/cosmokit 1.10.0`、`@deepseek-ai/cordis 4.2.0`。本包锁定 `zod 4.6.6`（完全一致）
  与 `@deepseek-ai/schemastery 3.19.0`：3.19.0 与 3.20.0 的构建产物逐字节相同，设置页本来就通过
  `schema.toJSON()` / `new Schema(json)` 跨副本传递 schema，因此没有行为差异需要为此重装。
  `@deepseek-ai/cosmokit ~1.9.0` 是该 schemastery 的传递依赖，本包从不 import；`cordis` 由 Host
  提供。
* **升级指南** —— 0.2.2-rc.5 → 0.3.0-alpha.1 之间涉及本插件表面的条目（Session state map 与
  Session data、投影发布 / 停止单元 / 缓存读取、React 19、`useTheme` 与响应式标准属性、插槽
  `className` 移除、Session 面板指示器及其移除、conversation focus kinds、General Settings 分组
  插槽、`models` Remote、`tool-call-parent`、`system-prompt-integrations`、`inspectSession`
  移除、`client-ui-rewind-removed`）在本插件中都不需要改动。

展示文本放在 `locale/*.json` 的 `meta` 下（`meta.title`、`meta.description`），这正是 rc.1 插件
管理器与设置页读取的位置。

0.1.2 未重新验证：组合包的实际加载（`application: applied`）、运行中 GUI 的徽标渲染、请求头中的
temperature 注入。desktop profile 目前没有选中本组合包（此前一次内核升级把它从
`dsh.profile.bundles` 中丢弃，而 `link:` 依赖仍在），实际核验前请按
[升级 DSH 之后](#升级-dsh-之后)重新启用。

### 升级 DSH 之后

内核升级可能重写 `dsh.profile.bundles`，把第三方组合包（包括本插件）丢成 `enabled: false`。
无需重装，直接重新启用：

```
plugin_manager({ action: "set_bundle", target: "@local/dsh-temperature-anchor", enabled: true })
```

## 它做什么

1. 在第一轮，把第一条用户消息判定为「任务类别 + 温度档」。
2. 通过重写 `agent/request` 的提案，把该档的 `temperature` 注入请求。
3. 在会话标题旁渲染 `T 0.20 · 低温`，读取的是与请求决策**同一个**函数的结果。
4. 不该控温时，**主动从提案中删除** `temperature`，而不是原样透传。

## 为什么是 `agent/request`，为什么必须主动删除

`agent/request` 是唯一一个返回值会被 agent loop 交给 `llm.prepareCall()` 的 waterfall。它的返回值会
被写成 `request/header`，而 loop 有断言校验「真实 LLM 调用 == 该 header」，因此注入的值**可证明**到达
了模型侧。

它交给监听器的种子是 `deepFreeze` 的；首次请求之后，种子就是**上一次请求的 config**，**包含上一次的
`temperature`**。由此推出：

* 监听器必须返回**新对象**——就地改冻结对象会抛错（或静默保留旧值）；
* 监听器「什么都不做」等于让旧温度继续存活。本插件所有不命中的分支都会显式删除该字段。

## 温度档位

| 档位 | 默认值 | 适用场景 |
|---|---|---|
| `low` | `0.20` | 精确需求生成代码与调试、数理公式推导、事实性问答、数据提取与分类 |
| `lowPlus` | `0.25` | 代码注释 / 文档字符串生成——仍在低温区间，取其上沿 |
| `mid` | `0.55` | 翻译、技术类与正式文本写作、偏日常问答 |
| `high` | `0.90` | 小说、玩梗文案、起名、头脑风暴 |

数值可调；默认值落在你要求的区间内（低温 `< 0.3`、中温 `0.4–0.7`、高温 `> 0.7`）。

## 第一轮是怎么读到的

锚点是**派生事实**，不是设置项：不写入 settings，也不追加自定义会话事件。

* 一个 session projection 折叠已提交日志，保存第一条 `user/message` 的文本。它是纯函数、可重放，
  所以 resume / fork / replay 结果一致。
* **首次请求是特例**：loop 在提交本轮 `user/message` **之前**就触发 `agent/request`，此时投影读到的
  还是空日志。`agent/pre-step` 更早执行且已持有本轮消息，于是由它捕获文本、只服务这一次请求。
  两条路径读的是同一段文本，因此之后数值不会再变。

后续轮次不再重新判定：第一轮即锚定整个会话。

## 判定逻辑

确定性打分——不调用模型、不额外消耗 token，同一句话永远得到同一个温度。内置约 44 条信号、覆盖九个
类别，另可用配置扩展。

```
权重       3 = 强，2 = 中
类别       code math fact extract（低温）、codeDoc（低温+）、translate techWrite chat（中温）、creative（高温）
结构       出现代码围栏 → code +2
清洗       打分前从指令文本中剔除：代码块、引用块、URL、@引用；否定词（"别写小说"）与引号内
           的提及（"'小说' 这个词"）不计分
胜出       分数最高者胜；跨档同分取**更低**档
锚定       胜者分数 >= minConfidence 才锚定
不锚定     纯粘贴（指令文本为空）、短寒暄、或证据不足
```

默认配置下的实例：

| 第一轮内容 | 结果 |
|---|---|
| 帮我实现一个带 LRU 的缓存类 | 低温 → 0.20 |
| 证明 √2 是无理数 | 低温 → 0.20 |
| Python 的 GIL 是什么？ | 低温 → 0.20 |
| 把这份简历里的项目经历提取成表格 | 低温 → 0.20 |
| 给这段代码加注释 | 低温+ → 0.25 |
| 把下面这段翻译成英文 | 中温 → 0.55 |
| 推荐几本科幻小说（chat/creative 同分） | 中温 → 0.55 |
| 帮我写一段朋友圈文案，最好有梗 | 高温 → 0.90 |
| 别写小说，只查一下 Python 的 GIL | 低温 → 0.20（否定不计分） |
| 继续 / `?` / 只粘贴代码 | 不锚定 → 删除 temperature |

## 何时**不**控温

以下任一命中，都会从提案中删除 `temperature`：

* `enabled: false`；
* 还没有锚点（没有第一轮、指令文本为空、或分数低于 `minConfidence`）；
* `origin: "subagent"` 且 `applyToSubagents` 为 `false`（默认）；
* `allowModels` 非空且当前 `provider/model` 不在白名单；
* 判定过程抛错（宁可无温度，也不让请求失败）。

## 安装

这是一个组合包，用插件管理器安装，不要手改 profile 文件：

```
plugin_manager({ action: "install_bundle", target: "<本包绝对路径>" })
```

务必读取返回的 `application` 字段：`applied` 才算生效。**新装**组合包可通过 HMR 即时生效；**替换**
已安装的包需要重启 profile 才能加载新的模块代际。卸载用 `remove_bundle`：它会移除包、组合包行与依赖
条目，并卸载插件的 effect（监听器、投影）。

## 配置项

全部属于行配置，可在 profile patch 或设置页中修改。

| 字段 | 默认 | 含义 |
|---|---|---|
| `enabled` | `true` | 总开关 |
| `applyToSubagents` | `false` | 是否同时控温子代理会话 |
| `minConfidence` | `3` | 锚定所需的最低胜者分数（3 = 一个强信号） |
| `temperatureLow` / `LowPlus` / `Mid` / `High` | `0.2 / 0.25 / 0.55 / 0.9` | 各档温度（钳制在 0–2） |
| `allowModels` | `[]` | `provider/model` 白名单；空表示全部路由 |
| `extraKeywordsLow` / `LowPlus` / `Mid` / `High` | `[]` | 追加的强（3 分）关键词 |
| `muteKeywords` | `[]` | 屏蔽内置关键词（误伤时用） |
| `showWhenInactive` | `true` | 未锚定时显示灰色 `T —` |
| `debugLogPath` | `''` | JSONL 决策日志的绝对路径；空表示关闭 |

`debugLogPath` 是排查「这次为什么没（有）温度」最快的手段：每次请求追加一行，包含判定结果、原因、
锚点来源以及种子/输出温度。

## 如何验证

1. 新建会话，第一句用确定性任务，例如：帮我实现一个带 LRU 的缓存类。
2. 标题行出现 `T 0.20 · 低温`。
3. 从持久化日志取证：`$DSH_HOME/sessions/<slug>/session-*/` 中每个 `request/header` 事件的
   `header.config` 都带 `"temperature":0.20`。
4. 验证「主动清除」：在一个已经记录过温度的会话里，让插件不再控温（停用插件，或在
   `applyToSubagents: false` 下继续子代理会话），下一条 `request/header` 中**没有** `temperature` 键。

## 已知限制

* **thinking 模式可能让 temperature 失效——这是「按供应商」而非「按 Harness」的行为。** 本插件只负责把
  值放进请求。`dsh-llm-deepseek` 会转发显式的 `temperature`，但 DeepSeek 端点在开启 thinking 时接受该
  字段却忽略其取值；本 profile 使用 `reasoningEffort: max`，因此温度会被发送并记录，但不改变采样。
  走 `dsh-llm-pi-ai` 的路由（Kimi、自定义网关等）同样会收到该字段——该适配器只对 `stop` 返回
  `UNSUPPORTED_OPTION`，并不拒绝 `temperature`——它是否生效由上游协议决定：有的在推理模式下忽略，有的
  直接拒绝非默认值，也有的照常生效。Harness 没有「按模型剥离或改写 temperature」的逻辑。要确认这个值
  真的起作用，请在会话里把推理强度选为 `off`，并用 `debugLogPath` 核对请求。
* **只按第一轮锚定是刻意设计。** 后续轮次即使任务变化也不会重判。
* **徽标展示的是「本会话的锚点」**，也就是插件在生效期间对该会话请求施加的值。若某会话的 agent 在插件
  安装之前就已创建，徽标仍会显示锚点，但那个已运行的 agent 并未被控制。
* **规则分类的上限就是词表**。可用 `extraKeywords*` 扩展，或用 `muteKeywords` 屏蔽误伤词。
* **卸载之后**，已经记录过温度的会话仍会把上次的值当作提案继续送——那是 agent loop 自身的种子行为，
  不是插件残留；新建会话是干净的。
* **`showWhenInactive` 目前不生效。** `conversation.session.header.actions` 不传任何 owner 专属
  props，浏览器侧也拿不到行配置，组件读不到该值，于是它永远会渲染徽标（包括插件不控温的会话）。
  该字段仍被 schema 接受；要真正生效，需要为 Client 侧建立一条配置通道。

## 开发

```
node test/classify.test.mjs     # 纯决策路径测试（18 条）
node --check index.js client.js
```

`src/` 刻意保持低依赖：`settings.js`、`classify.js`、`decide.js` 不 import 任何 Host 能力，可在普通
Node 进程里单测。`anchor.js` 需要 `zod`（投影 schema），`config.js` 需要 `@deepseek-ai/schemastery`
（行 schema）——二者都在 `package.json` 中声明并安装进本包自己的 `node_modules`，因为 Host 是通过链接
加载本包的。

## 许可

MIT，见 [LICENSE](LICENSE)。
