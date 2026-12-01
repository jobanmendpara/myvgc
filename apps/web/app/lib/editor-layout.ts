// The Editor layout (DEV-304): how the Team builder lays out a Pokémon build being edited on a
// wide screen. A Device setting of the Teams page, picked from its Display options.

// This file has no runtime imports, so `pnpm screenshots` can load it under plain Node.

/** The Editor layouts, in the order Display options lists them. */
export const EDITOR_LAYOUTS = ['whole-form', 'slot-rail', 'slot-strip'] as const
export type EditorLayout = (typeof EDITOR_LAYOUTS)[number]

export const EDITOR_LAYOUT_LABELS: Record<EditorLayout, string> = {
  'whole-form': 'Whole form',
  'slot-rail': 'Slot rail',
  'slot-strip': 'Slot strip',
}

/** What the Team builder shows until the User picks an Editor layout. */
export const DEFAULT_EDITOR_LAYOUT: EditorLayout = 'whole-form'

/** The Editor layout, a Device setting kept in localStorage under this key. */
export const EDITOR_LAYOUT_KEY = 'myvgc-editor-layout'

/** Reads the stored Editor layout. Anything else, or nothing at all, is Whole form. */
export const parseEditorLayout = (stored: string | null): EditorLayout =>
  EDITOR_LAYOUTS.find((layout) => layout === stored) ?? DEFAULT_EDITOR_LAYOUT
