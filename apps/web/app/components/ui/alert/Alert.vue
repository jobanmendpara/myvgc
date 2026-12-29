<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import type { AlertVariants } from '.'
import { CircleAlertIcon, InfoIcon } from '@lucide/vue'
import { cn } from 'cn'
import { alertVariants } from '.'

const props = defineProps<{
  class?: HTMLAttributes['class']
  variant?: AlertVariants['variant']
  /** The icon in the colour cell, instead of the variant's own. */
  icon?: Component
}>()
</script>

<template>
  <div data-slot="alert" :class="cn(alertVariants({ variant }), props.class)" role="alert">
    <span class="message-cell" :data-tone="variant === 'destructive' ? 'error' : undefined">
      <component
        :is="icon ?? (variant === 'destructive' ? CircleAlertIcon : InfoIcon)"
        class="size-5"
        aria-hidden="true"
      />
    </span>
    <div class="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-3 py-2.5">
      <slot />
    </div>
  </div>
</template>
