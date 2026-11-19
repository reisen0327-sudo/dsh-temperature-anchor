# Changelog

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
