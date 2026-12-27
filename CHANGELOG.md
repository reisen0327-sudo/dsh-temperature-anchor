# Changelog

## 0.1.5 — 2026-12-27

Compatibility re-verification for DeepSeek Harness `0.4.0-rc.1` (the installed desktop runtime and
its `@deepseek-ai/dsh` package both report `0.4.0-rc.1`). No runtime code change was required.

- `package.json`: plugin version `0.1.4` → `0.1.5` (this package's own patch SemVer);
  `engines.dsh` `^0.3.0-rc.5` → `^0.4.0-rc.1`, copying the running version as the lower bound.
  Under the host's bundled `semver 7.8.6` (`includePrerelease: true`) the old range does not accept
  `0.4.0-rc.1`, so the rc.1 installer refuses the old manifest. `evaluatePluginCompatibility` on
  rc.1 reports compatible for the final manifest; on `0.4.0` it also reports compatible; on
  `0.3.0-rc.5` it reports `requirements: {"engines.dsh":"^0.4.0-rc.1"}`. `^0.4.0-rc.1` accepts
  `0.4.0-rc.1`, `0.4.0-rc.2`, `0.4.0`, `0.4.1-rc.1`, `0.4.1` and `0.4.9` and refuses `0.3.0-rc.5`,
  `0.3.0`, `0.5.0-rc.1` and `0.5.0`. Dependency pins and the lockfile are unchanged.
- Host/source audit: the installed rc.1 `docs/upgrade-guide` now includes `v0.3.0-rc.3` (5 items),
  `v0.3.0-rc.4` (13), `v0.4.0-alpha.1` (12), `v0.4.0-alpha.2` (15) and `v0.4.0-alpha.3` (1); the
  official GitHub release `dsh-v0.4.0-rc.1` (2026-12-26) summarizes the changes since rc.5 and the
  GitHub compare `dsh-v0.3.0-rc.5...dsh-v0.4.0-rc.1` reports 1125 commits ahead (the API file list
  holds 300 changed files). A targeted audit of the packages this plugin touches, using the 394
  `@deepseek-ai` packages extracted from the installed rc.1 `app.asar`, found every seam intact:
  `ProjectionHandle` / `stateOf` / `readerFor` / `ProjectionDefinition` /
  `init(header, inheritedEventCount)` / `apply` / `sessionProjections.register()`;
  `agent/created`, `agent/disposed`, `agent/pre-step` (payload still carries `agent`, `messages`,
  `signal`; `PreStepDecision` is still `reject | enter`), `agent/request` (payload `{ agent, turn,
  step, signal }`, deep-frozen seed from controls plus selection); the loop still calls
  `llm.prepareCall(proposedConfig)` and still asserts that `provider`, `model` and
  `reasoningEffort` are unchanged; `temperature` is still an `LlmCallConfig` field;
  `conversation.session.header.actions` is still a session-scoped list slot with
  `ConversationHeaderActionOwnerProps` receiving no owner values; `SessionStandardProps` still
  carries `useProjection`; `slots.register` / `slots.inject` are unchanged;
  `window.__ModuleLoader__.load({ id, factory })` is still the registration path and the package
  manifest still accepts `platform`, `inject` and `immediately`; `ctx.locale.getLocale()` still
  returns the snapshot with `active`; the five theme tokens used by the badge are still declared.
  The upgrade-guide items reviewed (`agent/request-finish`, AgentFactory / `agents.create`,
  `agentCarrier` / `parentAgentOptionsForDelegation` removal, tool-registry selector removal,
  `EventOptions`, `:` associated keys, std timer, auxiliary models, pi-ai 1.11.0 catalog, PTC,
  workspace/Forge/session-search/compaction changes) touch no code path here: this plugin listens
  to `agent/request` (not `agent/request-error`), passes no boolean listener option, injects no
  dotted associated key, creates no agent and has no UI tool, workspace, PTC or compaction code.
- Dependency parity: rc.1 ships `zod 4.6.6`, `@deepseek-ai/schemastery 3.21.0`,
  `@deepseek-ai/cosmokit 1.11.0` and `@deepseek-ai/cordis 4.3.0`. The package still pins
  `zod 4.6.6` and `@deepseek-ai/schemastery 3.19.0`, with `@deepseek-ai/cosmokit ~1.9.0` as the
  latter's transitive requirement. The build files remain byte-identical to the host copies:
  schemastery `lib/index.mjs` sha256 `cfcbe46c7416bdb3…` and `lib/index.cjs`
  `aca1c1a47c7b6034…` (3.19.0 vs 3.21.0), cosmokit `lib/index.js`
  `ba44c0871656e4c7…` (1.9.0 vs 1.11.0), zod `v4/classic/index.js`
  `978a923075be24db…` (4.6.6 vs 4.6.6); `cordis` is host-provided. The lockfile is unchanged.
- Real rc.1 host verification in an isolated `DSH_HOME` / `DSH_AGENTS_HOME` (live desktop profile
  untouched): the rc.1 CLI initialized profiles `tempverify` (`web`) and `tempheadless` (`headless`),
  and `dsh plugin --profile <name> add link:C:/Users/Lagrima/.dsh/temperature-plugin` succeeded for
  both. The isolated rc.1 Web host on `127.0.0.1:58832` reports 247 plugins and 29 bundles through
  the real HTTP RPC surface: `pluginManager/listPlugins` lists `include:temperature-anchor` with
  module `@local/dsh-temperature-anchor`, `enabled: true`, `fiberPhase: active`, patchId
  `temperature-anchor`; `pluginManager/listBundles` lists the bundle with `version: "0.1.5"`,
  `enabled: true`, `installed: true`, `availability: "profile"`, `official: false`,
  `removable: true` and exactly one `temperature-anchor` row. The Web page's `__DSH_BOOT__` for
  rc.1 (`commit ffc697b`) lists entry `@local/dsh-temperature-anchor` with `inject:
  ["@deepseek-ai/dsh-client-ui-conversation"]` and `immediately: true`, and fetching its bundle URL
  returned HTTP 200 (5141 bytes) containing the `window.__ModuleLoader__.load` registration, the
  `conversation.session.header.actions` slot and the `useProjection` read.
- Real rc.1 headless behavior against a local OpenAI-compatible stub (the stub records only request
  bodies and non-sensitive metadata, never `Authorization`; a dummy non-secret key is used):
  - First turn 「帮我实现一个带 LRU 的缓存类」 in a fresh session: stub request 1 carried
    `temperature: 0.2`; decision `applied=true, reason=anchored, band=low, category=code,
    anchorSource=pending, anchorSeq=0, outputTemperature=0.2`; session `request/header` seq 12,
    `reason: "initial"`, config temperature `0.2`.
  - `--session-id` resume of that session with 「写一个关于时间循环的短篇小说」: stub request 2 still
    carried `temperature: 0.2`; decision `applied=true, reason=anchored, category=code,
    anchorSource=projection, anchorSeq=8, outputTemperature=0.2`; header seq 24, `reason: "resume"`,
    temperature `0.2`.
  - New session first turn 「继续」: stub request 3 had no `temperature` key; decision
    `applied=false, reason=no-signal, anchorSource=pending, anchorSeq=0`; header seq 12,
    `reason: "initial"`, without `temperature`.
  - Resume of the anchored session with 「请给我一个简短回答」 while the isolated profile
    temporarily appended `allowModels: [other/model]`: stub request 4 had no `temperature` key;
    decision `applied=false, reason=route, anchorSource=projection, anchorSeq=8`; header seq 34,
    `reason: "resume"`, without `temperature`. The profile patch was restored afterwards and
    verified to contain no `allowModels`.
  - All four CLI runs exited 0 with empty stderr; the stub's `hasTemperature` sequence was
    `[true, true, false, false]`. Unit tests 18/18 pass and `node --check` passes on all seven
    source files plus the test. `npm pack --dry-run` packs 16 files as
    `@local/dsh-temperature-anchor@0.1.5`. The rendered badge in a running GUI was not re-verified.

## 0.1.4 — 2026-12-24

Compatibility re-verification for DeepSeek Harness `0.3.0-rc.5` (the installed desktop runtime and
its `@deepseek-ai/dsh` package both report `0.3.0-rc.5`). No runtime code change was required.

- `package.json`: plugin version `0.1.3` → `0.1.4` (this package's own patch SemVer);
  `engines.dsh` `^0.3.0-rc.4` → `^0.3.0-rc.5`, copying the running version as the lower bound.
  The old range already accepted `0.3.0-rc.5` under the host's bundled `semver 7.8.6`
  (`includePrerelease: true`); `evaluatePluginCompatibility` on rc.5 reports compatible for the
  final manifest and rejects rc.4. `^0.3.0-rc.5` accepts rc.5, `0.3.0` and 0.3 patch releases and
  refuses rc.4 and older as well as `0.4.0`. Dependency pins and the lockfile are unchanged.
- Host/source audit: the official GitHub release `dsh-v0.3.0-rc.5` (2026-12-23) lists only the
  PowerShell tool's omitted-`description` execution compatibility and the status display for a
  foreground command that times out into a background job. The GitHub compare
  `dsh-v0.3.0-rc.4...dsh-v0.3.0-rc.5` has 7 commits; besides the release version bump across
  manifests, the changes are `dsh-tool-pwsh` (`src/index.ts`), the `dsh-client-ui-tool` terminal
  card (`terminal-card-model.ts`, `bash-sample.tsx`), tests, docs and snapshots. A file-by-file
  comparison of the 44 packages extracted from rc.4 against the rc.5 `app.asar` found no other
  code delta: every shared file is byte-identical apart from `package.json` version/dependency
  references and the release commit constant in `dsh-client-modules/lib/index.js`
  (`63fc956` → `2166715`). This plugin implements neither the shell tool nor any tool UI.
- All 45 rc.4 API assertions still pass against the rc.5 sources: `ctx.sessionProjections.register`
  and `ProjectionHandle.stateOf` / `readerFor`; `ProjectionDefinition` `init` / `apply` /
  `stateVersion`; `agent/created`, `agent/disposed`, `agent/pre-step`, `agent/request` and the
  loop's deep-frozen seed → `llm.prepareCall` + `request/header` path; `temperature` on
  `LlmCallConfig`; the `conversation.session.header.actions` list slot, `useProjection`,
  `ctx.slots.inject` / `register`, `window.__ModuleLoader__.load` and the `dsh.client` fields;
  `ctx.locale.getLocale().active`; and all five badge theme variables. The client module
  registration contract is unchanged.
- Dependency parity: rc.5 ships `zod 4.6.6`, `@deepseek-ai/schemastery 3.20.1`,
  `@deepseek-ai/cosmokit 1.10.1` and `@deepseek-ai/cordis 4.2.1`. The plugin's pinned
  schemastery 3.19.0, cosmokit 1.9.0 and zod 4.6.6 builds are still byte-identical to the host
  copies (`lib/index.mjs` sha256 `cfcbe46c7416bdb3…`, `lib/index.cjs`
  `aca1c1a47c7b6034…`, cosmokit `lib/index.js` `ba44c0871656e4c7…`, zod
  `v4/classic/index.js` `978a923075be24db…`), so the pins stay unchanged. `cordis` is
  host-provided.
- Upgrade guides: the installed rc.5 `docs/upgrade-guide` still ends at `v0.3.0-rc.2` (its rc.1
  and rc.2 items concern CUA, the built-in Chat preset and native cleanup; the guide has no
  rc.3/rc.4/rc.5 sections). The rc.3/rc.4 GitHub release notes were already checked for 0.1.3;
  the rc.5 changes above likewise touch no surface used here.
- Verified on the real rc.5 runtime in an isolated `DSH_HOME` with temp ports and a local
  OpenAI-compatible stub (the live desktop profile was not used):
  - Web host RPC: `pluginManager/listPlugins` reports `include:temperature-anchor` with
    `enabled: true`, `fiberPhase: active`, `patchId: temperature-anchor`;
    `pluginManager/listBundles` reports `@local/dsh-temperature-anchor` version `0.1.4`,
    `enabled: true`, `installed: true`, `availability: "profile"`, exactly one row.
  - Headless host, all four runs status 0 with empty stderr: (1) first turn
    「帮我实现一个带 LRU 的缓存类」 sent `temperature: 0.2` to the stub, decision `applied=true`,
    `reason=anchored`, `band=low`, `category=code`, `anchorSource=pending`, `anchorSeq=0`;
    session `session-cf00c7b9-ff6c-49ab-8253-783dca0b6e18` logged `temperature: 0.2` in
    `request/header` seq 12 (`initial`). (2) Resuming that session with
    「写一个关于时间循环的短篇小说」 still sent `0.2`, decision `anchorSource=projection`,
    `anchorSeq=8`, header seq 24 (`resume`). (3) Fresh session
    `session-053b15a7-81f9-4209-be92-d1cb2aeb14d1` starting with 「继续」 sent no `temperature`
    key, decision `applied=false`, `reason=no-signal`, header seq 12 without `temperature`.
    (4) Resuming the anchored session while the isolated profile temporarily set `allowModels` to
    `other/model` sent no `temperature`, decision `applied=false`, `reason=route`,
    `anchorSource=projection`, `anchorSeq=8`, header seq 34 without `temperature`; the profile
    patch was restored afterwards.
  - Unit tests 18/18 pass and `node --check` passes on all seven source files plus the test.
    The rendered badge in a running GUI was not re-verified.

## 0.1.3 — 2026-12-18

Compatibility re-verification for DeepSeek Harness `0.3.0-rc.4` (the installed desktop runtime and
its `@deepseek-ai/dsh` package both report `0.3.0-rc.4`). No runtime code change was required.

- `package.json`: plugin version `0.1.2` → `0.1.3` (this package's own patch SemVer, not the
  host's `0.3.0-rc.4`); `engines.dsh` `^0.3.0-rc.1` → `^0.3.0-rc.4`, copying the running version
  as the lower bound as the DSH docs require. Baseline: `0.1.2` had been released on rc.1 and
  had a recorded rc.2 pass. The old range already accepted `0.3.0-rc.4` under the rc.4 host's
  real semver (bundled `semver 7.8.6`, `includePrerelease: true`,
  `evaluatePluginCompatibility` → compatible); this bump is a support-window declaration, not a
  bug fix. `^0.3.0-rc.4` still accepts future `0.3.0-rc.x`, `0.3.0` and 0.3 patch releases, and
  now rejects rc.3 and older. The lockfile and dependency pins are unchanged.
- Host half re-checked against the rc.4 sources in the installed `app.asar`; no change needed.
  - `ctx.sessionProjections.register()` still yields an awaitable `ProjectionHandle` with
    `stateOf(session)` / `readerFor(session)`; `ProjectionDefinition` still takes `key`,
    `stateSchema`, `stateVersion`, `init(header, inheritedEventCount)`, `apply(state, event)` and
    `wire.viewSchema` / `wire.view`; an unchanged state reference still suppresses downstream
    work. `user/message` still stores the message as `event.data`; `SessionHeader.origin` is
    unchanged.
  - The loop still emits `agent/pre-step` with `payload.messages` before `agent/request`, whose
    seed is a deep-frozen `LlmCallConfig` copy and whose return value goes to
    `llm.prepareCall()`. `temperature` is still an `LlmCallConfig` field; the route assertions
    only reject changes to `provider` / `model` / `reasoningEffort`. `agent/created` /
    `agent/disposed`, `agent.session.id`, `agent.ctx.effect` / `agent.ctx.on`, `ctx.effect`,
    `ctx.on` and `ctx.logger?.warn` are unchanged.
  - Scope note from the rc.4 read: `requestHeaderLogged` is instance state, so on the first
    request of a resumed agent the loop builds the seed from the current selection plus
    `maxTokens` rather than the previous request header; later steps of one live agent instance
    do seed from its last logged header. The plugin still works on both because it writes the
    anchored temperature explicitly and deletes it on every non-applying branch.
- Client half re-checked against the rc.4 sources; no change needed.
  - The Web/Desktop clients still run React 19 (`dsh-client-ui-react` declares `^19.3.1`); this
    plugin only calls `React.createElement`, so none of the removed legacy APIs apply.
  - `dsh.client` still accepts `platform`, `immediately` and `inject`;
    `window.__ModuleLoader__.load` still registers `{ id, factory(require) }` and consumes the
    factory's returned exports. `conversation.session.header.actions` is still a `session`-scoped
    `list` slot passing no owner props; `useProjection` is still a `SessionStandardProps` member.
    `ctx.slots.inject(key, cb)` / `ctx.slots.register({ name, id, order }, Component)` are still
    the contribution API (the rc.4 slots documentation uses this exact slot as its example).
    `ctx.locale.getLocale()` still returns an immutable snapshot with `active`; all five badge
    theme variables (`--dsw-alias-border-l1`, `--dsw-alias-bg-layer-1`,
    `--dsw-alias-label-primary`, `--dsw-alias-label-secondary`, `--dsw-alias-brand-primary`) are
    still declared by the rc.4 theme.
- Upgrade guides: the installed rc.4 `docs/upgrade-guide` stops at `v0.3.0-rc.2`. Its four rc.2
  items (`chat-tools`, `computer-use-skill`, `cua-default-enabled`, `cua-native-cleanup`) and
  the one rc.1 item (`cua-bundle-retired`) concern the built-in Chat preset, the Computer Use
  skill offering/defaults, and an old native build directory. This plugin touches none of them:
  it replaces no preset, registers no skill or CUA/tool row, and has no native build; its `chat`
  category is a classifier label only. The official GitHub releases `dsh-v0.3.0-rc.3` (CUA
  enabled by default, CUA preview/input fixes, Chat-mode extra-tool fix) and `dsh-v0.3.0-rc.4`
  (optional Bash `description`) likewise name no surface this plugin uses. The earlier
  0.2.2-rc.5 → 0.3.0-alpha.1 findings recorded for 0.1.2 still do not apply.
- Dependency parity with the installed rc.4 runtime: `zod 4.6.6`, `@deepseek-ai/schemastery
  3.20.1`, `@deepseek-ai/cosmokit 1.10.1`, `@deepseek-ai/cordis 4.2.1`. `zod` matches exactly.
  The 3.20.1 schemastery `lib/index.mjs` / `lib/index.cjs` and the 1.10.1 cosmokit
  `lib/index.js` are byte-identical to the 3.19.0 / 1.9.0 copies this package pins (sha256
  prefixes `cfcbe46c7416bdb3`, `aca1c1a47c7b6034`, `ba44c0871656e4c7`), so the pins stay
  unchanged. `cosmokit` is never imported by this package; `cordis` is host-provided.
- Verified on the real rc.4 desktop runtime (Electron-as-Node, the `0.3.0-rc.4` packages inside
  `app.asar`), isolated `DSH_HOME`, temp ports, local OpenAI-compatible stub:
  - `pluginManager/listPlugins` → `include:temperature-anchor`, `enabled: true`,
    `fiberPhase: active`; `listBundles` for `@local/dsh-temperature-anchor` → `version: "0.1.3"`,
    `enabled: true`, `installed: true`, one `temperature-anchor` row.
  - A first turn 「帮我实现一个带 LRU 的缓存类」 sent `temperature: 0.2` to the stub provider and
    logged the same in `request/header`; a resumed session's unrelated creative turn still sent
    `0.2` from the projection anchor (`anchorSeq: 8`). A fresh session starting with 「继续」 sent
    no `temperature` key and logged `applied: false, reason: no-signal`; a resumed session with
    `allowModels` excluding the stub route also sent no `temperature` key
    (`applied: false, reason: route`).
  - `node --test test/classify.test.mjs` (18/18) and `node --check` on the entry, client, all
    five `src/*.js` and the test file pass. The baseline run on the untouched 0.1.2 dependency
    state passed the same checks before any edit.
- Not verified in this release: the rendered badge in a running GUI, a live DeepSeek provider
  call (temperature effectiveness remains provider/reasoning dependent), and the user's live
  desktop profile. The desktop profile does not select this bundle; re-enable with
  `plugin_manager({ action: "set_bundle", target: "@local/dsh-temperature-anchor", enabled: true })`.

## 0.1.2 — 2026-12-13

Compatibility re-verification for DeepSeek Harness `0.3.0-rc.1`, with an explicit
`engines.dsh` requirement. No runtime code change was required: every kernel surface this
plugin uses survived the release unchanged in name and contract.

- `package.json`: version `0.1.2`; `engines.dsh` added as `^0.3.0-rc.1` (lower bound copied
  from the running kernel, prerelease suffix included). The package is now refused with
  `incompatible-version` on kernels older than that, instead of loading and silently doing
  nothing when a surface moves. Dependency pins are unchanged, for the reason in the
  dependency bullet below.
- Host half re-checked against the rc.1 sources; no change was needed.
  - `ctx.sessionProjections.register()` still returns an awaitable registration whose
    `handle.stateOf(session)` / `readerFor(session)` read the current state. The State Map
    migration (`session-state-map`, `session-data-package`) moved the stored state behind the
    same call: the projection registry now registers on `ctx.sessionData`, keeps
    `stateVersion` / `stateSchema` rows, and warns `state "<key>" stopped at seq <n>` instead of
    `projection "<key>"`. None of that is visible to a definition author.
  - `ProjectionDefinition` keeps `key`, `stateSchema`, `stateVersion`, `init`, `apply`,
    `wire.viewSchema` and `wire.view`; `init` additionally receives the inherited-event count,
    which this plugin ignores (forked Sessions keep anchoring on the inherited first turn, as
    before).
  - `user/message` still carries the message itself as `event.data`; the plugin's fold, its
    same-reference return for ignored events, and its memoized view are all still valid.
  - `agent/request` still hands listeners the `deepFreeze`d seed (previous request header's
    config) and the loop still sends the returned object to `llm.prepareCall`; `temperature`
    is still an `LlmCallConfig` field, and the new assertion that the proposal cannot change
    `provider` / `model` / `reasoningEffort` is satisfied because the listener only rewrites
    `temperature`. The payload is now `{ turn, step, signal }`; this listener never read it,
    and it still takes `provider` / `model` from the proposal itself.
  - `agent/pre-step` still carries the admitted messages as `payload.messages` (plus `turn`,
    `step`, `signal`, `modelSelection`), so first-turn capture is unchanged.
    `agent/created` / `agent/disposed` still deliver `{ agent, source }` / `{ agent }`;
    `SessionHeader.origin`, `agent.session.id`, `agent.ctx`, `ctx.effect` and `ctx.on` are
    unchanged.
- Client half re-checked; no change was needed.
  - The Web/Desktop clients run React 19 (`react-19-client-runtime`). This plugin creates
    elements with `React.createElement` only, so the removed APIs (`ReactDOM.render`,
    `findDOMNode`, string refs, legacy context, `defaultProps`/`propTypes`) do not apply.
  - `conversation.session.header.actions` is still a `session`-scoped `list` slot
    (`ConversationHeaderActionOwnerProps` deliberately carries no owner values), and the
    standard Session props still include `useProjection`. `useTheme` plus the responsive and
    document hooks are now required members of `GlobalStandardProps`
    (`theme-standard-prop`, `responsive-standard-props`); the framework supplies them, this
    plugin builds no props by hand and reads none of them.
  - `window.__ModuleLoader__.load` (factory id = package name), the `dsh.client` fields
    (`platform`, `immediately`, `inject`), `ctx.slots.inject` / `ctx.slots.register`
    (`name`, `id`, `order`), `ctx.locale.getLocale().active` and every theme token the badge
    uses (`--dsw-alias-border-l1`, `--dsw-alias-bg-layer-1`, `--dsw-alias-label-primary`,
    `--dsw-alias-label-secondary`, `--dsw-alias-brand-primary`) still exist.
    `conversation.session.panel.indicator` (removed in 0.2.3-alpha.3) was never used here.
- Dependency parity: 0.3.0-rc.1 ships `zod 4.6.6`, `@deepseek-ai/schemastery 3.20.0`,
  `@deepseek-ai/cosmokit 1.10.0`, `@deepseek-ai/cordis 4.2.0`. `zod` matches exactly. The
  3.19.0 and 3.20.0 schemastery builds are byte-identical (`lib/index.mjs` sha256
  `cfcbe46c7416bdb3…`, `lib/index.cjs` `aca1c1a47c7b6034…`), and the Settings form already
  crosses the copy boundary through `schema.toJSON()` / `new Schema(json)`, so the pin stays
  at 3.19.0 rather than forcing a reinstall. `cosmokit ~1.9.0` is the transitive requirement
  of that schemastery and is never imported by this package; `cordis` is host-provided.
- Upgrade guides read for the 0.2.2-rc.5 → 0.3.0-alpha.1 range (session-state-map,
  session-data-package, session-data-service-binding, session-projection-publication,
  session-projection-stopped-units, projection-cache-cached-snapshot-options,
  react-19-client-runtime, theme-standard-prop, responsive-standard-props,
  slot-class-name-props, conversation-focus-kinds, general-settings-group-slots,
  session-panel-indicators, session-panel-indicator-removed, models-remote, tool-call-parent,
  system-prompt-integrations, session-query-inspect-session-removed, client-ui-rewind-removed)
  describe no surface this plugin consumes.
- Documentation: both READMEs state the rc.1 verification and the dependency reasoning; the
  `client-ui-rewind-removed` guide and the removed Session-panel indicator are recorded as
  not applicable.
- Surfaced but not changed: the `showWhenInactive` row config has never reached the client
  half — `conversation.session.header.actions` passes no owner props and the client plugin
  receives no row config, so `props.showWhenInactive` is always `undefined` and the badge
  always renders. Fixing it needs a config channel to the browser half, which is a design
  change rather than an upgrade fix; it is now listed under Known limitations in both READMEs.
- Verified: `node test/classify.test.mjs` (18/18), `node --check` on `index.js`, `client.js`,
  all five `src/*.js` and the test file, plus an import smoke test that loads `index.js` and
  folds/validates a sample projection (`init`, `apply`, `wire.view`, `stateSchema`,
  `viewSchema`).
- Not re-verified: live bundle composition (`application: applied`) and the rendered badge in
  a running GUI, and request-header temperature injection. The desktop profile currently does
  not select this bundle (`dsh.profile.bundles` lost it during an earlier kernel upgrade
  while the `link:` dependency survived), so re-enable it before a live check:

  ```
  plugin_manager({ action: "set_bundle", target: "@local/dsh-temperature-anchor", enabled: true })
  ```

## 0.1.1 — 2026-11-20

Compatibility re-verification for DeepSeek Harness `0.2.2-rc.5`, plus locale metadata and public
repository metadata.

- Re-verified against the rc.5 kernel sources; no runtime code change was required.
  - Host: `sessionProjections.register()` and `handle.stateOf()`; `ProjectionDefinition`
    (`key`, `stateSchema`, `stateVersion`, `init`, `apply`, `wire.viewSchema`, `wire.view`); the
    `user/message` event whose `data` is the message itself; the `agent/request` and `agent/pre-step`
    waterfall signatures; the `agent/created` / `agent/disposed` payloads; `agent.ctx.effect` and
    `agent.ctx.on`; `ctx.effect`.
  - Client: the `window.__ModuleLoader__.load` factory id equals the package name; the
    `conversation.session.header.actions` slot and the standard `useProjection` Session prop;
    `ctx.slots.inject` / `ctx.slots.register` options (`name`, `id`, `order`, `locale`);
    `ctx.locale.getLocale().active`; the badge's theme tokens (`--dsw-alias-border-l1`,
    `--dsw-alias-bg-layer-1`, `--dsw-alias-label-primary`, `--dsw-alias-label-secondary`,
    `--dsw-alias-brand-primary`).
  - Dependency parity with the kernel: `zod 4.6.6`, `@deepseek-ai/schemastery 3.19.0`,
    `@deepseek-ai/cosmokit 1.9.0`, `@deepseek-ai/cordis 4.1.0`. This package pins `zod 4.6.6`,
    `@deepseek-ai/schemastery 3.19.0` and `@deepseek-ai/cosmokit ~1.9.0`; `cordis` is host-provided.
  - The `v0.2.2-rc.3` and `v0.2.2-rc.4` upgrade guides (DeepSeek refusal error code, default web
    search provider) do not affect this plugin.
- Locale metadata moved under `meta`: `locale/en.json` and `locale/zh.json` now declare
  `meta.title` / `meta.description`, the location the rc.5 Plugin Manager and Settings read display
  text from. The previous flat object left the plugin list row showing the package name.
- Package metadata: version `0.1.1`; `repository`, `homepage`, `bugs` and `author` added; the
  `"./icon"` export added alongside the top-level `icon` field; `CHANGELOG.md` and `LICENSE` added to
  `files`. `private` remains `true` because the package is installed from a local path, not npm.
- Verified: the package installs and composes on `0.2.2-rc.5` — `dsh plugin --profile <name> add
  link:<path>` installed the linked package and selected the bundle, and `dsh --profile <name>
  --dump-config` composed the `temperature-anchor` row with its full config.
  `node test/classify.test.mjs` (18 cases), `node --check`, and the locale/package JSON checks pass.
- Not re-verified in this release: live bundle application (`application: applied`), the rendered
  header badge in a running GUI, and request-header temperature injection. No runtime logic changed,
  so the 0.1.0 behavior description still applies.
- Known DSH upgrade behavior: a kernel upgrade can rewrite `dsh.profile.bundles` and drop
  third-party bundles such as this one (mounted as `enabled: false`). Re-enable it without
  reinstalling:

  ```
  plugin_manager({ action: "set_bundle", target: "@local/dsh-temperature-anchor", enabled: true })
  ```
