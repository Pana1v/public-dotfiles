import type { Register, ThemeSetArgs } from 'claude-code'

import { EMBER } from './ember.js'
import { makeColors } from './make-colors.js'

// Blood rice (modules/rice/themes/blood.palette): black and blood red,
// white text, with the ember black hole moving behind it.
const P = {
  bg: '#0a0303',
  bg3: '#120506',
  card: '#180708',
  surface: '#2a0c0e',
  fg: '#f5f5f5',
  fg2: '#d4d4d4',
  dim2: '#a0a0a0',
  dim: '#8e8e8e',
  accent: '#ec0b12',
  red: '#ff1a1a',
  yellow: '#ffb84a',
  success: '#5fd38d',
}

const { theme, problems } = makeColors({
  label: 'Blood black hole',
  only: 'dark',
  roles: { accent: P.accent, danger: P.red, success: P.success, warning: P.yellow, pro: P.fg2 },
  dark: {
    gray: {
      anchors: {
        'surface-0': P.bg,
        'surface-1': P.bg3,
        'surface-2': P.card,
        'surface-3': P.surface,
        'text-primary': P.fg,
        'text-secondary': P.fg2,
        'text-muted': P.dim2,
      },
    },
  },
})

// ---------- the scene: the ember wallpaper, traced to vector ----------

function scene(): string {
  const css = [
    '.grain{animation:grain .6s steps(6) infinite}',
    '@keyframes grain{0%{transform:translate(0,0)}20%{transform:translate(-37px,23px)}40%{transform:translate(19px,-41px)}60%{transform:translate(-11px,-17px)}80%{transform:translate(43px,29px)}100%{transform:translate(0,0)}}',
  ].join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1309 1008" width="1309" height="1008" preserveAspectRatio="xMaxYMid slice">
<style>${css}</style>
<defs>
<filter id="trace" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="noise"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .9  0 0 0 0 .9  0 0 0 .55 -.2"/></filter>
</defs>
${EMBER}
<g opacity=".2"><rect class="grain" x="-60" y="-60" width="1430" height="1130" filter="url(#noise)"/></g>
</svg>`
}

const LOOK: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'blackhole', glass: { blur: 10, tint: P.bg, opacity: 0.45 } },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // Desktop app only: the terminal draws no theme.
    if (e.surface === 'terminal') {
      return next(e)
    }

    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) $.ui.toast(unpainted)

    await $.theme.set(LOOK)

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    if (e.props.scene !== 'blackhole') return next(e)
    const { Svg } = $.ui.resolve(e)
    return <Svg source={scene()} alt="An ember black hole" isInteractive />
  })
}
