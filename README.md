# Temperature Anchor

English | [中文](README.zh.md)

Anchors each Session's sampling `temperature` from the **first user turn only**, and shows the
value beside the conversation title. Built as a DeepSeek Harness bundle: a Host plugin that owns
the request decision, plus a browser plugin that renders the badge.

| | |
|---|---|
| Package / bundle | `@local/dsh-temperature-anchor` (row id `temperature-anchor`) |
| Host entry | `index.js` (`apply(ctx, config)`, `Config`) |
| Client entry | `client.js` (`window.__ModuleLoader__.load`) |
| Extension points | `agent/request` (waterfall), `agent/pre-step`, `agent/created`, `sessionProjections`, `conversation.session.header.actions` |

---

## Scope

Mainstream reasoning models do not allow sampling parameters to change while chain-of-thought is
on: the DeepSeek endpoint accepts `temperature` with thinking enabled but ignores its value, and
several other reasoning APIs reject or ignore it the same way. This plugin therefore targets
**local evaluation and ablation work** — benchmark harnesses, prompt and decoding sweeps,
temperature A/B comparisons, and any run where you own the route and can select reasoning `off` —
rather than everyday interactive coding sessions, where the anchored value may be sent and logged
but never reach sampling. See [Known limitations](#known-limitations) for the per-provider detail.

## Compatibility

Source-verified against the installed **DeepSeek Harness 0.4.0-rc.1** runtime, and declares
`engines.dsh: "^0.4.0-rc.1"`. The lower bound copies the running version with its prerelease
suffix. Under the host's real semver (`semver 7.8.6`, `includePrerelease: true`) the previous
`^0.3.0-rc.5` range does not accept rc.1, so the rc.1 installer refuses the old manifest and the
plugin's minimum host moves to the 0.4 line. `^0.4.0-rc.1` accepts rc.1, later `0.4.0-rc.x`
prereleases, `0.4.0` and `0.4.x` patch releases, and refuses `0.3.x` and `0.5.0-rc.1`.

Checked against the rc.1 sources in the installed `app.asar`; **no runtime code change was required**:

* **Host** — `ctx.sessionProjections.register()` still returns an awaitable handle whose
  `stateOf(session)` / `readerFor(session)` read the current state. `ProjectionDefinition` still
  takes `key`, `stateSchema`, `stateVersion`, `init(header, inheritedEventCount)` (the count is
  ignored here), `apply`, `wire.viewSchema` and `wire.view`; returning the same state reference
  for an ignored event still suppresses downstream work. `user/message` still carries the
  message as `event.data`, and `SessionHeader.origin` is unchanged. `agent/pre-step` still
  carries `payload.messages`; `agent/request` still hands listeners the deep-frozen seed and
  the loop still sends the returned object to `llm.prepareCall()`, where `temperature` remains
  an `LlmCallConfig` field. The route assertions only reject changes to `provider`, `model` and
  `reasoningEffort`, which this listener never edits. On the first request of a resumed agent
  the loop builds the seed from the current selection plus `maxTokens`, not the previous
  request header; later steps of one live agent instance seed from its last logged header. The
  plugin writes the anchored value explicitly and deletes it on every non-applying branch, so
  it works on both. `agent/created` / `agent/disposed`, `agent.session.id`, `agent.ctx`,
  `ctx.effect`, `ctx.on` and `ctx.logger?.warn` are unchanged.
* **Client** — the Web and Desktop clients still run React 19 (`dsh-client-ui-react` declares
  `^19.3.1`); this plugin only calls `React.createElement`. `conversation.session.header.actions`
  is still a `session`-scoped `list` slot that passes no owner props, and `useProjection` is
  still a member of `SessionStandardProps`. `window.__ModuleLoader__.load` still registers
  `{ id, factory(require) }` and consumes the factory's returned exports; the `dsh.client`
  fields (`platform`, `immediately`, `inject`), `ctx.slots.inject` / `ctx.slots.register`
  (`name`, `id`, `order`), and `ctx.locale.getLocale().active` are unchanged. The badge's theme
  tokens (`--dsw-alias-border-l1`, `--dsw-alias-bg-layer-1`, `--dsw-alias-label-primary`,
  `--dsw-alias-label-secondary`, `--dsw-alias-brand-primary`) are all still declared by the
  rc.1 theme. `conversation.session.panel.indicator` (removed in 0.2.3-alpha.3) is not used.
* **Dependencies** — rc.1 ships `zod 4.6.6`, `@deepseek-ai/schemastery 3.21.0`,
  `@deepseek-ai/cosmokit 1.11.0` and `@deepseek-ai/cordis 4.3.0`. This package still pins
  `zod 4.6.6` exactly and `@deepseek-ai/schemastery 3.19.0`: the 3.21.0 and 3.19.0 builds are
  byte-identical (`lib/index.mjs` sha256 `cfcbe46c7416bdb3…`, `lib/index.cjs`
  `aca1c1a47c7b6034…`), and the Settings form already crosses the copy boundary through
  `schema.toJSON()` / `new Schema(json)`. `@deepseek-ai/cosmokit ~1.9.0` is that schemastery's
  transitive requirement and is never imported here; its 1.11.0 `lib/index.js` is likewise
  byte-identical (`ba44c0871656e4c7…`) to the resolved 1.9.0 copy. The host's `zod` and this
  package's copy also share `v4/classic/index.js` sha256 `978a923075be24db…`. `cordis` is
  host-provided. The lockfile is unchanged.
* **Upgrade guides** — the installed rc.1 `docs/upgrade-guide` now adds `v0.3.0-rc.3` (5 items),
  `v0.3.0-rc.4` (13 items), `v0.4.0-alpha.1` (12), `v0.4.0-alpha.2` (15) and `v0.4.0-alpha.3` (1),
  alongside the older sections. None of them changes a surface this plugin uses: it registers no
  preset, skill or CUA/tool row, has no native build (its `chat` category is a classifier label
  only), passes no boolean third argument to `ctx.on`/`ctx.once` and no dotted associated-service
  key in `inject`/`ctx.inject`/`ctx.get`, does not create agents or listen to
  `agent/request-error`, and has no workspace, Forge, PTC, compaction or auxiliary-model code.
  The official GitHub release `dsh-v0.4.0-rc.1` summarizes the changes since rc.5 (session search,
  auxiliary models, multi-directory workspaces, Cordis `:`, `EventOptions`, Agent/SubAgent
  refactors, `agent/request-finish`, tool-registry selector removal, pi-ai 1.11.0, Forge split,
  compaction changes and so on); the request/response seam checked above is unchanged, and the
  `pi-ai` catalog changes touch only built-in model entries, not the custom explicit stub route
  used for verification. The earlier 0.2.2-rc.5 → 0.3.0-alpha.1 items recorded for 0.1.2 still do
  not apply.

Locale display text lives under `meta` (`meta.title`, `meta.description`) in `locale/*.json`, which
is where the Plugin Manager and Settings read it.

0.1.5 was verified on the real rc.1 runtime in an isolated `DSH_HOME` with temp ports and a local
OpenAI-compatible stub. `pluginManager/listPlugins` reports `include:temperature-anchor` as
`enabled: true`, `fiberPhase: active`, and `listBundles` reports `@local/dsh-temperature-anchor`
as `version: "0.1.5"`, `enabled: true`, `installed: true`, `availability: "profile"`, with one
`temperature-anchor` row. The rc.1 boot graph lists the package entry with its `inject` and
`immediately: true`, and the host serves the registered client bundle (`plugins/??…`, HTTP 200,
5141 bytes) containing the header-slot registration and `useProjection` read. A first turn
「帮我实现一个带 LRU 的缓存类」 sent `temperature: 0.2` to the provider and logged the same in
`request/header` (seq 12, `reason: "initial"`); resuming that session with a creative prompt kept
`0.2` from the projection (`anchorSeq: 8`, `request/header` seq 24, `reason: "resume"`); a fresh
session starting with 「继续」 sent no `temperature` key (`no-signal`); and resuming the anchored
session while the isolated profile temporarily excluded the stub route with `allowModels` also
sent none (`route`, `request/header` seq 34). The rendered badge in a running GUI was not
re-verified. The live desktop profile still does not select this bundle (an earlier kernel
upgrade dropped it from `dsh.profile.bundles` while the `link:` dependency remained), so re-enable
it with the command under [Upgrading DSH](#upgrading-dsh) before a manual check.

### Upgrading DSH

A kernel upgrade can rewrite `dsh.profile.bundles` and drop third-party bundles such as this one
(mounted as `enabled: false`). Re-enable it without reinstalling:

```
plugin_manager({ action: "set_bundle", target: "@local/dsh-temperature-anchor", enabled: true })
```

## What it does

1. On a Session's first turn, classifies the first user message into a task category and a band.
2. Injects the band's `temperature` by rewriting the `agent/request` proposal.
3. Renders `T 0.20 · 低温` beside the Session title, reading the same decision the request used.
4. When the plugin should not control a request, it **deletes** `temperature` from the proposal
   instead of passing it through.

## Why `agent/request`, and why deletion matters

`agent/request` is the only waterfall whose return value the agent loop feeds to
`llm.prepareCall()`. The value it returns is logged as `request/header` and the loop asserts the
outgoing LLM call matches that header, so an injected value provably reaches the provider.

The seed it hands listeners is `deepFreeze`d and, after the first request, is the **previous
request's config** — including any `temperature` that request carried. Consequences:

* the listener must return a **new** object; mutating the seed throws (or silently keeps the old value);
* a listener that "does nothing" keeps the old temperature alive. Every non-applying path here
  removes the field explicitly.

## Temperature bands

| Band | Default | Used for |
|---|---|---|
| `low` | `0.20` | precise code generation and debugging, math derivation, factual Q&A, extraction and classification |
| `lowPlus` | `0.25` | comment / docstring generation — inside the low range, at its upper edge |
| `mid` | `0.55` | translation, technical and formal writing, everyday answers |
| `high` | `0.90` | fiction, memes, naming, brainstorming |

Values are user-tunable; the defaults keep the requested ranges (low `< 0.3`, mid `0.4–0.7`,
high `> 0.7`).

## How the first turn is read

The anchor is a **derived fact**, not a setting. It is not written to settings, and no custom
session event is appended.

* A session projection folds the committed log and keeps the text of the first `user/message`.
  It is pure and replay-safe, so resume, fork and replay agree.
* The **first** request is special: the loop calls `agent/request` *before* committing that turn's
  `user/message`, so the projection still reads an empty log. `agent/pre-step`, which runs earlier
  and already carries the admitted messages, captures the text for exactly that request.
  Both paths read the same text, so the value never changes afterwards.

Later turns are never re-evaluated: the first turn anchors the Session for its whole life.

## Classification

Deterministic scoring — no model call, no extra tokens, and the same message always yields the
same temperature. Built in: ~44 signals across nine categories, plus the configured extras.

```
weight       3 = strong, 2 = medium
categories   code math fact extract (low), codeDoc (lowPlus), translate techWrite chat (mid), creative (high)
structure    a fenced code block adds 2 to `code`
clean-up     fenced blocks, block quotes, URLs and @-references are removed from the
             instruction text before scoring; negated keywords ("别写小说") and quoted
             keywords ("'小说' 这个词") do not score
winner       highest score wins; a tie across bands goes to the LOWER band
anchor       the winner anchors only when its score >= minConfidence
no anchor    pure paste (instruction text empty), short chatter, or too little evidence
```

Concrete examples (default config):

| First message | Band |
|---|---|
| 帮我实现一个带 LRU 的缓存类 | low → 0.20 |
| 证明 √2 是无理数 | low → 0.20 |
| Python 的 GIL 是什么？ | low → 0.20 |
| 把这份简历里的项目经历提取成表格 | low → 0.20 |
| 给这段代码加注释 | lowPlus → 0.25 |
| 把下面这段翻译成英文 | mid → 0.55 |
| 推荐几本科幻小说 (chat/creative tie) | mid → 0.55 |
| 帮我写一段朋友圈文案，最好有梗 | high → 0.90 |
| 别写小说，只查一下 Python 的 GIL | low → 0.20 (negation ignored) |
| 继续 / `?` / pasted code only | no anchor → temperature deleted |

## When the plugin does NOT control a request

Any of these removes `temperature` from the proposal:

* `enabled: false`;
* no anchor yet (no first turn, empty instruction, or score below `minConfidence`);
* `origin: "subagent"` while `applyToSubagents` is `false` (default);
* `allowModels` is non-empty and the current `provider/model` is not listed;
* classification throws (the request proceeds without a temperature rather than failing).

## Install

The package is a bundle; install it with the plugin manager, not by editing profile files:

```
plugin_manager({ action: "install_bundle", target: "<absolute path to this package>" })
```

Read the returned `application` field: `applied` means live. Installing a **new** bundle can
activate through HMR; replacing an installed package requires a profile restart to load a fresh
module generation. Use `remove_bundle` to uninstall; it removes the package, the bundle row and
the dependency entry, and unloads the plugin effects (listeners, projection).

## Configuration

Every field is a row config; edit it in the profile patch or from Settings.

| Field | Default | Meaning |
|---|---|---|
| `enabled` | `true` | master switch |
| `applyToSubagents` | `false` | control subagent sessions too |
| `minConfidence` | `3` | minimum winning score (3 = one strong signal) |
| `temperatureLow` / `LowPlus` / `Mid` / `High` | `0.2 / 0.25 / 0.55 / 0.9` | band values (clamped to 0–2) |
| `allowModels` | `[]` | `provider/model` allow-list; empty means all routes |
| `extraKeywordsLow` / `LowPlus` / `Mid` / `High` | `[]` | extra strong (3-point) keywords |
| `muteKeywords` | `[]` | built-in keywords to disable |
| `showWhenInactive` | `true` | show a muted `T —` badge when nothing is anchored |
| `debugLogPath` | `''` | absolute path of a JSONL decision log; empty disables it |

`debugLogPath` is the fastest way to answer "why did this request get (no) temperature": each
request appends one line with the decision, its reason, the anchor source and the seed/output
temperature.

## Verify it

1. Start a new chat whose first message is a determinate request, e.g. 帮我实现一个带 LRU 的缓存类.
2. The title row shows `T 0.20 · 低温`.
3. The durable log proves the request: every `request/header` event in
   `$DSH_HOME/sessions/<slug>/session-*/` carries `"temperature":0.20` inside `header.config`.
4. To see removal: in a session that already logged a temperature, make the plugin not control the
   next request (disable the plugin, or continue a subagent session with `applyToSubagents: false`).
   The next `request/header` has **no** `temperature` key.

## Known limitations

* **Thinking mode can neutralize temperature — per provider, not per harness.** This plugin only
  puts the value into the request. `dsh-llm-deepseek` forwards an explicit `temperature`, but the
  DeepSeek endpoint accepts it with thinking enabled and ignores its value; this profile runs
  `reasoningEffort: max`, so the value is sent and logged yet does not change sampling. Routes served
  by `dsh-llm-pi-ai` (Kimi, custom gateways, …) receive the same field — that adapter rejects
  `stop` with `UNSUPPORTED_OPTION` but not `temperature` — and whether it takes effect is decided by
  that provider's protocol: some ignore it under reasoning, some reject a non-default value
  outright, some honor it. The harness has no per-model gate that strips or rewrites `temperature`.
  To be sure the value matters, select reasoning `off` for the session and confirm the request with
  `debugLogPath`.
* **Anchoring is first-turn-only by design.** Later turns never re-anchor, even if the task changes.
* **The badge shows the Session's anchor**, which is what the plugin applies to requests made while
  it is active. For a Session whose agent was created before the plugin was installed, the badge
  still shows the anchor although that already-running agent is not controlled.
* **Rule-based classification** is only as good as its evidence table. Extend `extraKeywords*` or
  silence misfiring words with `muteKeywords`.
* **After uninstalling**, a Session that already logged a temperature keeps proposing the last
  logged value. That is the agent loop's own seed behaviour, not plugin residue; a new Session
  starts clean.
* **`showWhenInactive` has no effect yet.** `conversation.session.header.actions` passes no
  owner-specific props, and the browser half receives no row config, so the component cannot see
  the value and always renders the badge in sessions the plugin does not control. The field is
  still accepted by the schema; wiring it needs a config channel to the client half.

## Development

```
node test/classify.test.mjs     # pure decision tests (18 cases)
node --check index.js client.js
```

`src/` is dependency-light by design: `settings.js`, `classify.js` and `decide.js` import nothing
from the Host, so they can be tested in a plain Node process. `anchor.js` needs `zod` (projection
schemas) and `config.js` needs `@deepseek-ai/schemastery` (row schema); both are declared in
`package.json` and installed into this package's own `node_modules`, because the Host loads the
package through a link.

## License

MIT — see [LICENSE](LICENSE).
