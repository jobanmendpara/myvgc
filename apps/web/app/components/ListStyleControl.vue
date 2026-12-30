<script setup lang="ts">
import { SHAPES, SLANT_CHOICE, type Shape } from '@/lib/controls'
import { LIST_STYLES, type ListStyle } from '@myvgc/core/schema'
import { LayoutListIcon, ListIcon, ListTreeIcon } from '@lucide/vue'

// The three-way List style control at the top of a list. Native radios, so the keyboard and
// screen readers work as usual; the names are hidden behind icons to fit the list column.
const props = defineProps<{ name: string; disabled?: boolean; shape?: Shape }>()
const model = defineModel<ListStyle>()

const OPTIONS = {
  compact: { label: 'Compact', icon: ListIcon },
  detailed: { label: 'Detailed', icon: LayoutListIcon },
  grouped: { label: 'Grouped', icon: ListTreeIcon },
} satisfies Record<ListStyle, unknown>
</script>

<template>
  <div
    role="radiogroup"
    aria-label="List style"
    class="inline-flex h-8 shrink-0 items-center gap-1.5 px-1"
    :class="{ 'opacity-60': disabled }"
  >
    <label
      v-for="value in LIST_STYLES"
      :key="value"
      :title="OPTIONS[value].label"
      :class="[SLANT_CHOICE, 'h-8 px-2.5', SHAPES[props.shape ?? 'slanted']]"
    >
      <input
        v-model="model"
        type="radio"
        class="sr-only"
        :name="name"
        :value="value"
        :disabled="disabled"
      />
      <component :is="OPTIONS[value].icon" class="size-4" aria-hidden="true" />
      <span class="sr-only">{{ OPTIONS[value].label }}</span>
    </label>
  </div>
</template>
