# 53. The app has its own design language

Date: 2026-12-29
Status: Accepted (MYVGC-939)

## Context
ADR 3 chose shadcn-vue, and the app kept its default look. It felt like any other web app, not one about competing. The maintainer picked a style for each of thirteen component groups from prototypes (`docs/prototypes/components.md`), aiming for speed and intensity to match the app icon.

## Decision
- **Type:** Barlow for text. Barlow Condensed, upright capitals, for headings and labels, and italic for buttons and the app's name.
- **Fonts ship with the app** (the `@fontsource` packages, OFL), Latin and Latin Extended only. The service worker keeps them, so they show with no signal and no other site is asked.
- **Surfaces:** 3px corners, thin borders, ruled rows. Only buttons have depth. Panels that stand over or apart from the page (overlays, messages, data) take a strong outline.
- **Header:** dark in both modes, on every palette.
- **Accents** (buttons, the bar beside page titles, "you are here" lines, the selected row) are the chosen palette's `--primary`. Error, win, loss and waiting colours are fixed: red means an error or a loss, green a win or done, amber waiting.
- **Slant:** buttons, badges and toggles are slanted blocks.
- **Motion** stops under `prefers-reduced-motion`. No shine sweep.
- The styles are built into the components, variants and theme tokens in `apps/web`. The prototypes' override CSS is a reference only.

## Consequences
- shadcn-vue components are still the base, but a newly added one needs restyling before it matches.
- Characters outside Latin fall back to a system font.
- The precache grows by the font files.
