<script setup lang="ts">
import type { MoveCategory } from '@myvgc/core/schema'

/** A move's damage category as a small coloured pill: Physical, Special or Status. */
defineProps<{ category: MoveCategory }>()

const CATEGORY_CLASSES: Record<MoveCategory, string> = {
  Physical: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200',
  Special: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  Status: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200',
}
</script>

<template>
  <span
    class="rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap"
    :class="CATEGORY_CLASSES[category]"
    >{{ category }}</span
  >
</template>
