<script setup lang="ts">
import { ArrowDownIcon, ArrowUpIcon, EllipsisVerticalIcon, XIcon } from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'

/** A filled slot's menu: Move up, Move down, Remove. */
const props = defineProps<{ index: number; count: number }>()
const emit = defineEmits<{ remove: []; reorder: [to: number] }>()

const MENU_ITEM =
  'data-[highlighted]:bg-muted data-[disabled]:text-muted-foreground flex min-h-9 cursor-pointer items-center gap-2 rounded px-2 text-sm outline-none data-[disabled]:cursor-default [&_svg]:size-4'
</script>

<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="`Options for Pokémon ${props.index + 1}`"
      >
        <EllipsisVerticalIcon aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        align="end"
        :side-offset="4"
        class="bg-popover z-30 min-w-36 rounded-md border p-1 shadow-md"
      >
        <DropdownMenuItem
          :class="MENU_ITEM"
          :disabled="props.index === 0"
          @select="emit('reorder', props.index - 1)"
        >
          <ArrowUpIcon aria-hidden="true" /> Move up
        </DropdownMenuItem>
        <DropdownMenuItem
          :class="MENU_ITEM"
          :disabled="props.index === props.count - 1"
          @select="emit('reorder', props.index + 1)"
        >
          <ArrowDownIcon aria-hidden="true" /> Move down
        </DropdownMenuItem>
        <DropdownMenuItem :class="MENU_ITEM" @select="emit('remove')">
          <XIcon aria-hidden="true" /> Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
