// The site theme: a palette plus a mode. Both are kept per device in localStorage and applied
// as `data-palette` and `data-mode` on <html>. `data-mode` is always the resolved mode (light
// or dark), so the CSS never has to know about "system". The inline script in nuxt.config.ts
// repeats this logic before first paint, so keep the two in step.

export const PALETTES = [
  // The default comes first, so it heads the picker.
  { value: 'red-blue', label: 'Red vs blue' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'pikachu', label: 'Pikachu' },
  { value: 'lapras', label: 'Lapras' },
  // The app icon's color schemes. Their tokens share one set of rules in main.css.
  { value: 'mono', label: 'Mono' },
  { value: 'ink', label: 'Ink' },
  { value: 'volt', label: 'Volt' },
  { value: 'ember', label: 'Ember' },
  { value: 'ocean', label: 'Ocean' },
  { value: 'grape', label: 'Grape' },
  { value: 'forest', label: 'Forest' },
  { value: 'sand', label: 'Sand' },
  { value: 'sun-moon', label: 'Sun vs moon' },
  { value: 'pink-teal', label: 'Pink vs teal' },
  { value: 'orange-purple', label: 'Orange vs purple' },
] as const

export const MODES = [
  { value: 'system', label: 'System appearance' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const

export type Palette = (typeof PALETTES)[number]['value']
export type Mode = (typeof MODES)[number]['value']

export const PALETTE_KEY = 'myvgc-palette'
export const MODE_KEY = 'myvgc-mode'
export const DEFAULT_PALETTE: Palette = 'red-blue'
export const DEFAULT_MODE: Mode = 'system'

export function parsePalette(value: unknown): Palette {
  return PALETTES.find((p) => p.value === value)?.value ?? DEFAULT_PALETTE
}

export function parseMode(value: unknown): Mode {
  return MODES.find((m) => m.value === value)?.value ?? DEFAULT_MODE
}

export function resolveMode(mode: Mode, systemPrefersDark: boolean): 'light' | 'dark' {
  if (mode === 'system') return systemPrefersDark ? 'dark' : 'light'
  return mode
}

export function applyTheme(palette: Palette, mode: Mode): 'light' | 'dark' {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const root = document.documentElement
  root.dataset.palette = palette
  const resolved = resolveMode(mode, dark)
  root.dataset.mode = resolved
  return resolved
}
