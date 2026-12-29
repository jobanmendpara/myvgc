// Static shell for the Splash screen: markup, CSS and one tiny inline script, added to the HTML
// that Nitro renders (`nuxt dev`) or prerenders (`nuxt generate`).
//
// Wave: each letter hops once in turn, left to right (`--i` * stagger as its delay). The hop takes
// the first part of the period, peaking at its fifth, then the letter rests until the next cycle.
// The timings come from app/lib/splash-timing.ts, which also holds the Splash screen for one full
// wave before it leaves.
//
// Colour: on the Neutral palette the whole name is in the accent colour (the theme's `--primary`).
// On every other palette the name is in the text colour and one letter at a time, the
// one hopping, is in the accent colour. The windows are computed from the same timings as the hop,
// in a second animation on the same span with the same duration and delay, so colour and hop
// cannot drift apart and it is pure CSS. Reduced motion stops both animations: the name stays
// still in its resting colour (the accent colour on Neutral, the text colour on the others), with
// no accent letter.
//
// The letters are drawn from `data-letter` by CSS, so the page has no text "MyVGC" in it besides
// the app's own: a locator that looks for that text, such as the smoke test's, never finds the
// Splash screen first. The container's aria-label gives it its accessible name.
//
// The fallback colours after each `var()` are for a built page whose main.css is not linked in the
// static HTML; they match the Neutral palette.
import { defineNitroPlugin } from 'nitropack/runtime'
import {
  FADE_MS,
  SPLASH_PEAK_FRACTION,
  SPLASH_PERIOD_MS,
  SPLASH_STAGGER_MS,
} from '../../../app/lib/splash-timing'

/** The mark the inline script leaves, so app/plugins/splash.client.ts knows when it was shown. */
const SHOWN_MARK = 'splash-shown'

const LETTERS = ['M', 'y', 'V', 'G', 'C']

const pct = (ms: number) => `${((ms / SPLASH_PERIOD_MS) * 100).toFixed(3)}%`
const peakMs = SPLASH_PEAK_FRACTION * SPLASH_PERIOD_MS
const accentFrom = pct(peakMs - SPLASH_STAGGER_MS / 2)
const accentTo = pct(peakMs + SPLASH_STAGGER_MS / 2)

const MARKUP =
  `<div id="splash" data-splash role="status" aria-label="MyVGC">` +
  `<div class="splash-name" aria-hidden="true">` +
  LETTERS.map((letter, i) => `<span data-letter="${letter}" style="--i:${i}"></span>`).join('') +
  `</div></div>` +
  `<script>performance.mark('${SHOWN_MARK}')</script>`

const CSS = `
#splash{
  --splash-bg:var(--background,#fff);--splash-text:var(--foreground,#0a0a0a);--splash-accent:var(--primary,#171717);
  --splash-rest:var(--splash-text);
  position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;
  pointer-events:none;background:var(--splash-bg);color:var(--splash-rest);
  font-family:ui-sans-serif,system-ui,sans-serif,"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol","Noto Color Emoji";
  transition:opacity ${FADE_MS}ms ease-out;
}
html[data-mode=dark] #splash{
  --splash-bg:var(--background,#0a0a0a);--splash-text:var(--foreground,#fafafa);--splash-accent:var(--primary,#e5e5e5);
}
html[data-palette=neutral] #splash,html:not([data-palette]) #splash{--splash-rest:var(--splash-accent)}
#splash.splash-leaving{opacity:0}
#splash .splash-name{
  display:flex;font-size:clamp(2.5rem,10vw,3.5rem);font-weight:700;font-style:italic;line-height:1;
  font-family:'Barlow Condensed','Arial Narrow',sans-serif;letter-spacing:.03em;text-transform:uppercase;
  transform:translateY(-4dvh);
}
#splash .splash-name span::before{content:attr(data-letter)}
#splash .splash-name span{
  display:inline-block;color:inherit;
  animation:splash-hop ${SPLASH_PERIOD_MS}ms infinite,splash-accent ${SPLASH_PERIOD_MS}ms infinite;
  animation-delay:calc(var(--i) * ${SPLASH_STAGGER_MS}ms);
}
@keyframes splash-hop{
  0%{transform:translateY(0);animation-timing-function:cubic-bezier(.3,.7,.4,1)}
  20%{transform:translateY(-.3em);animation-timing-function:cubic-bezier(.6,0,.9,.5)}
  40%,100%{transform:translateY(0)}
}
@keyframes splash-accent{
  0%{color:var(--splash-rest);animation-timing-function:step-end}
  ${accentFrom}{color:var(--splash-accent);animation-timing-function:step-end}
  ${accentTo},100%{color:var(--splash-rest)}
}
@media (prefers-reduced-motion:reduce){
  #splash{transition:none}
  #splash .splash-name span{animation:none}
}
`

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:html', (html) => {
    html.head.push(`<style>${CSS}</style>`)
    html.bodyPrepend.unshift(MARKUP)
  })
})
