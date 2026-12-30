<script setup lang="ts">
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  EllipsisVerticalIcon,
  XIcon,
} from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'

/**
 * A filled slot's menu: move it towards the start or the end, or remove it. The moves are named for
 * the way the slots run: up and down, or left and right across the Slot strip.
 */
const props = defineProps<{ index: number; count: number; across?: boolean }>()
const emit = defineEmits<{ remove: []; reorder: [to: number] }>()

const MENU_ITEM = 'menu-item'
</script>

<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        shape="unslanted-flat"
        size="icon"
        :class="{ 'h-9 w-7': props.across }"
        :aria-label="`Options for Pokémon ${props.index + 1}`"
      >
        <EllipsisVerticalIcon aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        align="end"
        :side-offset="4"
        class="overlay-box z-30 min-w-36 overflow-hidden"
      >
        <DropdownMenuItem
          :class="MENU_ITEM"
          :disabled="props.index === 0"
          @select="emit('reorder', props.index - 1)"
        >
          <component :is="props.across ? ArrowLeftIcon : ArrowUpIcon" aria-hidden="true" />
          {{ props.across ? 'Move left' : 'Move up' }}
        </DropdownMenuItem>
        <DropdownMenuItem
          :class="MENU_ITEM"
          :disabled="props.index === props.count - 1"
          @select="emit('reorder', props.index + 1)"
        >
          <component :is="props.across ? ArrowRightIcon : ArrowDownIcon" aria-hidden="true" />
          {{ props.across ? 'Move right' : 'Move down' }}
        </DropdownMenuItem>
        <DropdownMenuItem :class="MENU_ITEM" @select="emit('remove')">
          <XIcon aria-hidden="true" /> Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
