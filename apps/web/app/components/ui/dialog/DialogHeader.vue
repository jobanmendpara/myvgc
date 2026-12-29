<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from 'cn'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <div
    data-slot="dialog-header"
    :class="
      cn(
        'bg-secondary -mx-6 -mt-6 flex flex-col gap-2 border-b px-6 py-3.5 pr-14 text-left',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
