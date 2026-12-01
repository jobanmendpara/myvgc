<script setup lang="ts">
import type { TypeId } from '@myvgc/core/schema'
import { TYPES_LAYOUT_HINTS, TYPES_LAYOUT_LABELS, TYPES_LAYOUTS } from '@/lib/types-layout'

/**
 * Display options' Types layout choices, on the Types page (DEV-305): Chart, List and
 * Calculator, each previewed as a sketch of the page. A choice applies at once; Enter on one
 * closes the dialog (`done`).
 */
defineProps<{
  /** The look of each choice, shared with the dialog's other choices. */
  choiceClass: string
}>()
const emit = defineEmits<{ done: [] }>()

const { layout, setLayout } = useTypesLayout()

const SAMPLE_TYPES: TypeId[] = ['fire', 'water', 'grass']
// A corner of the chart: Fire, Water and Grass attacking each other.
const SAMPLE_CELLS = [
  ['½', '½', '2'],
  ['2', '½', '½'],
  ['½', '2', '½'],
]
const FIRE_WEAK_TO: TypeId[] = ['water', 'ground', 'rock']
const CELL_CLASSES: Record<string, string> = {
  '2': 'bg-emerald-600 text-white',
  '½': 'bg-red-500 text-white',
}
</script>

<template>
  <fieldset class="flex flex-col gap-2">
    <legend class="mb-2 text-sm font-medium">Types layout</legend>
    <label
      v-for="value in TYPES_LAYOUTS"
      :key="value"
      :class="[choiceClass, 'items-center justify-between']"
    >
      <input
        type="radio"
        class="sr-only"
        name="types-layout"
        :value="value"
        :checked="layout === value"
        @change="setLayout(value)"
        @keydown.enter.prevent="emit('done')"
      />
      <span class="flex min-w-0 flex-col text-sm">
        <span class="font-medium">{{ TYPES_LAYOUT_LABELS[value] }}</span>
        <span class="text-muted-foreground">{{ TYPES_LAYOUT_HINTS[value] }}</span>
      </span>
      <span aria-hidden="true" class="flex w-28 shrink-0 flex-col gap-1">
        <template v-if="value === 'chart'">
          <span class="grid w-fit grid-cols-[repeat(4,1rem)] gap-px text-center text-[0.6rem]">
            <span />
            <TypeIcon v-for="type in SAMPLE_TYPES" :key="type" :type="type" :size="16" />
            <template v-for="(row, at) in SAMPLE_CELLS" :key="at">
              <TypeIcon :type="SAMPLE_TYPES[at]" :size="16" />
              <span
                v-for="(cell, column) in row"
                :key="column"
                class="leading-4 font-semibold"
                :class="CELL_CLASSES[cell]"
                >{{ cell }}</span
              >
            </template>
          </span>
        </template>
        <template v-else-if="value === 'list'">
          <span
            v-for="type in SAMPLE_TYPES"
            :key="type"
            class="flex items-center gap-1 border-b pb-0.5 last:border-b-0"
          >
            <TypeIcon :type="type" :size="14" labelled />
          </span>
        </template>
        <span v-else class="bg-muted/60 flex flex-col gap-1 rounded-md border p-1.5">
          <span class="flex items-center gap-1">
            <TypeIcon type="fire" :size="20" />
            <span class="text-xs font-semibold">Fire</span>
          </span>
          <!-- What Fire is weak to. -->
          <span class="flex gap-0.5">
            <TypeIcon v-for="type in FIRE_WEAK_TO" :key="type" :type="type" :size="14" />
          </span>
        </span>
      </span>
    </label>
  </fieldset>
</template>
