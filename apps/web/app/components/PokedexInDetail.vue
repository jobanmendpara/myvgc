<script setup lang="ts">
import type { Described } from '@myvgc/core/schema'

/**
 * A move's, item's or ability's two descriptions: the short one, then the long one under "In
 * detail" when it says more.
 */
defineProps<{ entry: Described }>()
</script>

<template>
  <p>{{ entry.shortDesc }}</p>
  <slot />
  <section v-if="entry.desc !== entry.shortDesc" class="flex flex-col gap-1">
    <h2 class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">In detail</h2>
    <p class="text-muted-foreground text-sm leading-relaxed">{{ entry.desc }}</p>
  </section>
</template>
