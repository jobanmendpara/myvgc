<script setup lang="ts">
import type { AlertDialogActionProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { cn } from 'cn'
import { AlertDialogAction } from 'reka-ui'
import { buttonVariants, type ButtonVariants } from '@/components/ui/button'

const props = defineProps<
  AlertDialogActionProps & { class?: HTMLAttributes['class']; shape?: ButtonVariants['shape'] }
>()

const delegatedProps = reactiveOmit(props, 'class', 'shape')
</script>

<template>
  <AlertDialogAction
    v-bind="delegatedProps"
    :class="cn(buttonVariants({ shape: props.shape }), props.class)"
  >
    <slot />
  </AlertDialogAction>
</template>
