/**
 * Browser half of the temperature-anchor plugin.
 *
 * Registers one compact pill beside the Session title. The value is read from
 * the Host projection through the standard `useProjection` prop, so the badge
 * shows exactly what the request waterfall decided — never a UI-side guess.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-temperature-anchor',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    // Must match ANCHOR_KEY in src/anchor.js.
    const PROJECTION_KEY = 'temperatureAnchor'

    const BAND_LABEL = {
      low: { zh: '低温', en: 'low' },
      lowPlus: { zh: '低温+', en: 'low+' },
      mid: { zh: '中温', en: 'mid' },
      high: { zh: '高温', en: 'high' },
    }

    const REASON_LABEL = {
      anchored: { zh: '已按第一轮锚定', en: 'anchored from the first turn' },
      'no-anchor': { zh: '尚无第一轮可锚定', en: 'no first turn to anchor yet' },
      'no-signal': { zh: '第一轮无可用特征', en: 'no usable feature in the first turn' },
      'low-confidence': { zh: '第一轮特征不足', en: 'not enough evidence in the first turn' },
      'pure-paste': { zh: '第一轮只有粘贴内容', en: 'the first turn is only pasted material' },
      disabled: { zh: '插件已停用', en: 'plugin disabled' },
      subagent: { zh: '子代理会话不控温', en: 'subagent sessions are not controlled' },
      route: { zh: '当前模型不在白名单', en: 'model outside allowModels' },
    }

    // A locale snapshot read once per client activation; falling back keeps the
    // badge renderable when the locale service is not composed.
    let readLang = () => 'en'

    function label(map, lang) {
      const entry = map[lang] ?? map.en
      return entry
    }

    function styleFor(anchored) {
      return {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        height: '20px',
        padding: '0 8px',
        borderRadius: '999px',
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: anchored ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-secondary)',
        font: 'inherit',
        fontSize: '11px',
        lineHeight: '1',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        userSelect: 'none',
        cursor: 'default',
      }
    }

    function TemperatureBadge(props) {
      // `useProjection` is a standard Session-scope prop; a missing provider is
      // still rendered (as inactive) instead of throwing inside the header slot.
      const readProjection = typeof props.useProjection === 'function' ? props.useProjection : () => undefined
      const view = readProjection(PROJECTION_KEY) ?? null
      const lang = readLang()
      const status = view !== null && typeof view.status === 'string' ? view.status : 'no-anchor'
      const anchored = status === 'anchored' && typeof view.temperature === 'number'
      const showInactive = props.showWhenInactive !== false

      if (!anchored && !showInactive) return null

      const value = anchored ? view.temperature.toFixed(2) : '—'
      const band = anchored ? label(BAND_LABEL[view.band] ?? BAND_LABEL.mid, lang) : ''
      const reason = label(REASON_LABEL[status] ?? REASON_LABEL['no-anchor'], lang)
      const detail = anchored
        ? `${reason} · ${view.category ?? ''} · score ${view.top}`
        : reason
      const title = lang === 'zh' ? `temperature = ${value}\n${detail}` : `temperature = ${value}\n${detail}`
      const aria = lang === 'zh'
        ? `当前温度 ${value}${band === '' ? '' : `，${band}`}`
        : `current temperature ${value}${band === '' ? '' : `, ${band}`}`

      const children = [
        h('span', { key: 'prefix', style: { opacity: 0.65 } }, 'T'),
        h(
          'span',
          {
            key: 'value',
            style: anchored
              ? { fontWeight: 600, color: 'var(--dsw-alias-brand-primary)' }
              : { fontWeight: 600 },
          },
          value,
        ),
      ]
      if (band !== '') {
        children.push(
          h('span', { key: 'band', style: { opacity: 0.7 } }, '·'),
          h('span', { key: 'band-label' }, band),
        )
      }

      return h(
        'span',
        {
          role: 'status',
          'aria-label': aria,
          title,
          style: styleFor(anchored),
          'data-temperature-anchor': status,
        },
        children,
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        readLang = () => {
          try {
            const snapshot = ctx.locale.getLocale()
            return snapshot !== null && typeof snapshot === 'object' && snapshot.active === 'zh' ? 'zh' : 'en'
          } catch {
            return 'en'
          }
        }
        ctx.slots.inject('conversation.session.header.actions', () =>
          ctx.slots.register(
            {
              name: 'conversation.session.header.actions',
              id: 'temperature-anchor',
              order: 30,
            },
            TemperatureBadge,
          ),
        )
      },
    }
  },
})
