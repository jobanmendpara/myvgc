import type { ListStyle } from '@myvgc/core/schema'

type ClassValue = string | string[]

/** How one List style looks, on wide screens (`wide`) or on their own page. */
export interface ListStyleLook {
  /** The list column's width on wide screens. */
  columnWidth: string
  /** Whether the rows show under the list's group headings. */
  headings: boolean
  /** Around all the rows. */
  frame: (wide: boolean) => string
  /** Each group's list of rows. */
  list: (wide: boolean) => string
  /** Each row's link, including how it marks the selected row. */
  link: (wide: boolean) => ClassValue
}

/** A focused row's or control's ring, as every list shows it. */
export const focus = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

/** A row's link: a filled row with an accent bar on the left marks the one open beside the list. */
const row = [
  focus,
  'hover:bg-muted/50 focus-visible:ring-inset aria-[current=page]:bg-secondary aria-[current=page]:shadow-[inset_4px_0_0_var(--primary)]',
]
/** One thin box around rows with rules between them. */
const box = 'bg-card overflow-hidden rounded-lg border'

/**
 * Every List style's look, in one place: ListColumn and ListRows read it and the row components
 * fill one slot per List style, so a fourth List style is one more entry here. All are ruled rows
 * (Ruled, MYVGC-947); they differ in how much a row holds and in their group headings.
 */
export const LIST_STYLE_LOOKS: Record<ListStyle, ListStyleLook> = {
  compact: {
    columnWidth: 'w-[320px]',
    headings: false,
    frame: () => '',
    list: (wide) => (wide ? 'flex flex-col divide-y border-b' : `flex flex-col divide-y ${box}`),
    link: (wide) => [
      ...row,
      'flex items-center justify-between gap-3 px-3.5 text-sm aria-[current=page]:font-medium',
      wide ? 'py-2' : 'py-3',
    ],
  },
  detailed: {
    columnWidth: 'w-[360px]',
    headings: false,
    frame: () => '',
    // In two columns, each cell draws its own rule, and the box clips the outer ones.
    list: (wide) =>
      wide
        ? 'flex flex-col divide-y border-b'
        : `grid grid-cols-1 md:grid-cols-2 [&>li]:shadow-[0_0_0_0.5px_var(--border)] ${box}`,
    link: (wide) => [
      ...row,
      'flex flex-col',
      wide ? 'gap-1.5 px-3.5 py-3 text-sm' : 'h-full gap-2 p-4',
    ],
  },
  grouped: {
    columnWidth: 'w-[320px]',
    headings: true,
    frame: (wide) => (wide ? '' : box.replace('overflow-hidden', 'overflow-clip')),
    list: () => 'divide-y',
    link: (wide) => [...row, 'flex flex-col gap-0.5 px-3.5 text-sm', wide ? 'py-2' : 'py-2.5'],
  },
}
