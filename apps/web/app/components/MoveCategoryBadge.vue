<script setup lang="ts">
import type { MoveCategory } from '@myvgc/core/schema'

/** A move's damage category as a small coloured slanted block: Physical, Special or Status. */
defineProps<{ category: MoveCategory }>()

const CATEGORY_CLASSES: Record<MoveCategory, string> = {
  Physical: '[--slant:#c2410c]',
  Special: '[--slant:#0369a1]',
  Status: '[--slant:#52525b]',
}
</script>

<template>
  <span
    class="slant mx-0.5 px-2.5 py-0.5 font-heading text-[0.85rem] leading-tight font-bold tracking-[0.06em] text-white uppercase whitespace-nowrap"
    :class="CATEGORY_CLASSES[category]"
    >{{ category }}</span
  >
</template>
