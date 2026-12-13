# Changelog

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
