<script setup lang="ts">
import type { AlertDialogCancelProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { cn } from 'cn'
import { AlertDialogCancel } from 'reka-ui'
import { buttonVariants, type ButtonVariants } from '@/components/ui/button'

const props = defineProps<
  AlertDialogCancelProps & { class?: HTMLAttributes['class']; shape?: ButtonVariants['shape'] }
>()

const delegatedProps = reactiveOmit(props, 'class', 'shape')
</script>

<template>
  <AlertDialogCancel
    v-bind="delegatedProps"
    :class="
      cn(buttonVariants({ variant: 'outline', shape: props.shape }), 'mt-2 sm:mt-0', props.class)
    "
  >
    <slot />
  </AlertDialogCancel>
</template>
