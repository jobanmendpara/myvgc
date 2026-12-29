<script setup lang="ts">
import type { SwitchRootEmits, SwitchRootProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { cn } from 'cn'
import { SwitchRoot, SwitchThumb, useForwardPropsEmits } from 'reka-ui'

const props = defineProps<SwitchRootProps & { class?: HTMLAttributes['class'] }>()
const emits = defineEmits<SwitchRootEmits>()

const delegatedProps = reactiveOmit(props, 'class')
const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <SwitchRoot
    data-slot="switch"
    v-bind="forwarded"
    :class="
      cn(
        'peer relative isolate inline-flex h-6.5 w-12 shrink-0 cursor-pointer items-center before:absolute before:inset-0 before:-z-10 before:-skew-x-14 before:rounded-[4px] before:bg-[color-mix(in_oklab,var(--foreground),var(--background)_72%)] data-[state=checked]:before:bg-foreground outline-ring focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-solid disabled:cursor-not-allowed disabled:opacity-50',
        props.class,
      )
    "
  >
    <SwitchThumb
      data-slot="switch-thumb"
      class="data-[state=checked]:bg-background pointer-events-none ml-0.75 block size-5 -skew-x-14 rounded-[2px] bg-white transition-transform data-[state=checked]:translate-x-5.5 motion-reduce:transition-none"
    />
  </SwitchRoot>
</template>
