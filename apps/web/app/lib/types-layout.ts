// The Types layout (DEV-305): how the Pokédex's Types page shows the type chart, a Device setting
// chosen from the Types page's Display options. It imports nothing, so `pnpm screenshots` can load
// it with Node as it is.

/** The Types layouts, in the order Display options lists them. */
export const TYPES_LAYOUTS = ['chart', 'list', 'calculator'] as const
export type TypesLayout = (typeof TYPES_LAYOUTS)[number]

export const TYPES_LAYOUT_LABELS: Record<TypesLayout, string> = {
  chart: 'Chart',
  list: 'List',
  calculator: 'Calculator',
}

/** What Display options says under each layout's name. */
export const TYPES_LAYOUT_HINTS: Record<TypesLayout, string> = {
  chart: 'the picker above the whole type chart',
  list: 'a row per type, each opening its entry',
  calculator: 'the picker first, the chart on request',
}

/** What the Types page shows until the User picks a Types layout. */
export const DEFAULT_TYPES_LAYOUT: TypesLayout = 'chart'

/** The Types layout, a Device setting kept in localStorage under this key. */
export const TYPES_LAYOUT_KEY = 'myvgc-types-layout'

/** Reads what's stored. Anything else, or nothing at all, leaves the page as Chart. */
export const parseTypesLayout = (stored: string | null): TypesLayout =>
  TYPES_LAYOUTS.find((layout) => layout === stored) ?? DEFAULT_TYPES_LAYOUT

/**
 * Whether a path is the Types page itself (`pokedexTypesPath`), the one page with a Types layout;
 * a type's entry has none.
 */
export const onTypesPage = (path: string) => path.replace(/\/$/, '') === '/pokedex/types'
