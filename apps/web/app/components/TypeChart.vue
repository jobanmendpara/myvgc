<script setup lang="ts">
import {
  type Effectiveness,
  effectiveness,
  type TypeId,
  type TypePlaces,
  TYPES,
} from '@myvgc/core/schema'
import { multiplierLabel } from '@/lib/format'
import { scrollToReveal } from '@/lib/scroll-to-reveal'
import {
  type TypeChartCell,
  typeChartCellLit,
  typeChartColumnLit,
  typeChartHighlights,
  typeChartRowLit,
} from '@/lib/type-chart'

/**
 * The whole 18 × 18 type chart, as the Types page's Chart layout shows it (and Calculator, on
 * request): attacking types down
 * the side, defending types across the top. Both headers stay put while it scrolls inside its box,
 * sideways on a phone. Cells show 2, ½ or 0, with 1× blank. The first picked type's column and the
 * second's row are highlighted, and the cell where they cross is outlined. Hovering a cell
 * highlights its row and column.
 * The rules come from core, so it works with no signal.
 */
const props = defineProps<{
  /** The types picked on the Types page: the first's column and the second's row are highlighted. */
  picked: TypePlaces
}>()

const hovered = ref<TypeChartCell>()

const CELL_TEXT: Record<Effectiveness, string> = { 2: '2', 1: '', 0.5: '½', 0: '0' }
const CELL_CLASSES: Record<Effectiveness, string> = {
  2: 'bg-emerald-600 font-semibold text-white',
  1: '',
  0.5: 'bg-red-500 font-semibold text-white',
  0: 'bg-black font-semibold text-white dark:ring-1 dark:ring-white/25 dark:ring-inset',
}

// Opaque, so the cells don't show through the sticky headers as they scroll under them.
const LIT = 'bg-[color-mix(in_oklab,var(--primary)_15%,var(--background))]'
// A lit coloured cell keeps its colour inside a frame of the same tint, so the whole row and
// column read as lit and the 2, ½ and 0 stay readable.
const LIT_FRAME =
  'shadow-[inset_0_0_0_3px_color-mix(in_oklab,var(--primary)_15%,var(--background))]'

// The picked types' crossing cell: a foreground line with a background-coloured band inside it,
// so one of the two stands out on green, red, black and blank cells in either theme.
const CROSSING =
  'outline-foreground outline-2 -outline-offset-2 shadow-[inset_0_0_0_4px_var(--background)]'
const HOVERED = 'outline-primary outline-2 -outline-offset-2'

const rows = computed(() =>
  TYPES.map((attacker) => ({
    ...attacker,
    cells: TYPES.map((defender) => ({
      ...defender,
      value: effectiveness(attacker.id, defender.id),
    })),
  })),
)

const highlights = computed(() => typeChartHighlights(props.picked, hovered.value))
const isCell = (cell: TypeChartCell | undefined, attacker: TypeId, defender: TypeId) =>
  cell?.attacker === attacker && cell?.defender === defender
const isCrossing = (attacker: TypeId, defender: TypeId) =>
  isCell(highlights.value.crossing, attacker, defender)
const isHovered = (attacker: TypeId, defender: TypeId) => isCell(hovered.value, attacker, defender)

// On a phone the chart is wider than its box, so a picked column far right (Ghost, Fairy) starts
// out of view. When the picks change, and on load with kept picks, scroll the box (never the page)
// to the crossing cell, or with one type picked to its header: a column's across, a row's down. Nothing moves when
// it's already in view, on desktop where the whole chart fits, or when the picks are cleared.
const box = useTemplateRef('box')
const corner = useTemplateRef('corner')

function revealPicked() {
  const pickedColumn = highlights.value.pickedColumn
  if (!box.value || !corner.value) return
  const target =
    box.value.querySelector('[data-picked="crossing"]') ??
    box.value.querySelector('[data-picked="column"]') ??
    box.value.querySelector('[data-picked="row"]')
  if (!target) return
  const boxRect = box.value.getBoundingClientRect()
  const targetRect = target.getBoundingClientRect()
  const cornerRect = corner.value.getBoundingClientRect()
  const scroll = scrollToReveal(
    {
      scrollLeft: box.value.scrollLeft,
      scrollTop: box.value.scrollTop,
      width: box.value.clientWidth,
      height: box.value.clientHeight,
      coveredLeft: cornerRect.width,
      coveredTop: cornerRect.height,
    },
    {
      // A row's header stays at the left edge, so with only a row picked nothing moves across.
      left:
        pickedColumn === undefined
          ? box.value.scrollLeft + cornerRect.width
          : targetRect.left - boxRect.left - box.value.clientLeft + box.value.scrollLeft,
      top: targetRect.top - boxRect.top - box.value.clientTop + box.value.scrollTop,
      width: pickedColumn === undefined ? 0 : targetRect.width,
      height: targetRect.height,
    },
  )
  if (!scroll) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  box.value.scrollTo({ ...scroll, behavior: reduceMotion ? 'auto' : 'smooth' })
}

onMounted(revealPicked)
watch(() => [highlights.value.pickedColumn, highlights.value.pickedRow], revealPicked, {
  flush: 'post',
})
// A lit blank cell takes the tint, a lit coloured one the frame. The crossing cell's own band
// replaces the frame, since both are inset shadows.
const cellLight = (attacker: TypeId, defender: TypeId, value: Effectiveness) =>
  !typeChartCellLit(highlights.value, { attacker, defender })
    ? ''
    : value === 1
      ? LIT
      : isCrossing(attacker, defender)
        ? ''
        : LIT_FRAME
</script>

<template>
  <section aria-labelledby="type-chart-heading" class="flex min-w-0 flex-col gap-2">
    <h2 id="type-chart-heading" class="font-semibold">Type chart</h2>
    <p id="type-chart-note" class="text-muted-foreground text-sm">
      Attacking type down the side, defending type across the top.
    </p>
    <!-- Positioned, so the box also clips the cells' screen-reader text. That text is
         absolutely positioned, and would otherwise widen the whole page on a phone. -->
    <div
      ref="box"
      class="border-foreground relative max-h-[70dvh] max-w-full self-start overflow-auto rounded-md border-[1.5px]"
      data-testid="type-chart"
    >
      <table
        class="border-separate border-spacing-0 text-xs"
        aria-labelledby="type-chart-heading"
        aria-describedby="type-chart-note"
        @mouseleave="hovered = undefined"
      >
        <thead>
          <tr>
            <td
              ref="corner"
              class="bg-background text-muted-foreground sticky top-0 left-0 z-20 border-r border-b p-1 text-center text-[0.625rem] leading-tight whitespace-nowrap"
            >
              <span aria-hidden="true">Atk ↓<br />Def →</span>
            </td>
            <th
              v-for="defender in TYPES"
              :key="defender.id"
              scope="col"
              class="sticky top-0 z-10 border-b p-1 transition-colors"
              :class="typeChartColumnLit(highlights, defender.id) ? LIT : 'bg-background'"
              :data-picked="highlights.pickedColumn === defender.id ? 'column' : undefined"
            >
              <TypeIcon :type="defender.id" :size="22" class="mx-auto" />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <th
              scope="row"
              class="sticky left-0 z-10 border-r p-1 transition-colors"
              :class="typeChartRowLit(highlights, row.id) ? LIT : 'bg-background'"
              :data-picked="highlights.pickedRow === row.id ? 'row' : undefined"
            >
              <TypeIcon :type="row.id" :size="22" />
            </th>
            <td
              v-for="cell in row.cells"
              :key="cell.id"
              class="border-border/60 size-8 min-w-8 border-b border-l text-center tabular-nums"
              :class="[
                CELL_CLASSES[cell.value],
                cellLight(row.id, cell.id, cell.value),
                isCrossing(row.id, cell.id) ? CROSSING : isHovered(row.id, cell.id) ? HOVERED : '',
              ]"
              :data-picked="isCrossing(row.id, cell.id) ? 'crossing' : undefined"
              :title="`${row.name} on ${cell.name}: ${multiplierLabel(cell.value)}`"
              @mouseenter="hovered = { attacker: row.id, defender: cell.id }"
            >
              <span aria-hidden="true">{{ CELL_TEXT[cell.value] }}</span>
              <span class="sr-only">{{ multiplierLabel(cell.value) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
