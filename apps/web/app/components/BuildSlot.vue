<script setup lang="ts">
import {
  ArrowDownIcon,
  ArrowUpIcon,
  EllipsisVerticalIcon,
  GripVerticalIcon,
  ScanSearchIcon,
  TriangleAlertIcon,
  XIcon,
} from '@lucide/vue'
import { useMediaQuery } from '@vueuse/core'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'
import type { LegalityProblem } from '@myvgc/core/schema'
import type { BuildDraft } from '@/lib/team-form'

/**
 * One filled slot of the Team builder. With a mouse or trackpad it's reordered by dragging, with
 * a menu for keyboards and screen readers; on a phone it has its own buttons.
 */
const props = defineProps<{
  build: BuildDraft
  index: number
  count: number
  error?: string
  /** What's illegal about it. These never stop a save (ADR 18). */
  problems?: LegalityProblem[]
  /** What the reader wasn't sure of, for a slot read from a file (ADR 24). */
  flags?: string[]
  /** The slot open in the build editor's columns, highlighted (DEV-302). */
  active?: boolean
}>()
const emit = defineEmits<{ edit: []; remove: []; reorder: [to: number] }>()

const finePointer = useMediaQuery('(pointer: fine)')
const names = useChampionsNames()
const nameOf = (kind: 'species' | 'items', id: string) => names.data.value?.[kind][id] ?? id

const title = computed(() => {
  if (!props.build.species) return 'No species yet'
  const species = nameOf('species', props.build.species)
  return props.build.nickname ? `${props.build.nickname} (${species})` : species
})
const moveCount = computed(() => props.build.moves.filter(Boolean).length)
const { style: spriteStyle } = useSpriteStyle()

const MENU_ITEM =
  'data-[highlighted]:bg-muted data-[disabled]:text-muted-foreground flex min-h-9 cursor-pointer items-center gap-2 rounded px-2 text-sm outline-none data-[disabled]:cursor-default [&_svg]:size-4'
</script>

<template>
  <li
    class="flex items-center gap-1 rounded-lg border p-2"
    :class="[
      props.error ? 'border-destructive/50' : '',
      props.active ? 'border-primary bg-primary/10 ring-primary ring-2' : '',
    ]"
    :aria-current="props.active ? 'true' : undefined"
    data-testid="build-slot"
  >
    <GripVerticalIcon
      v-if="finePointer"
      class="text-muted-foreground size-4 shrink-0 cursor-grab"
      aria-hidden="true"
    />
    <!-- Inline: the Sprite before the title. Leading slot and Stacked tiles: a slot to the left. -->
    <Sprite
      v-if="spriteStyle !== 'inline' && props.build.species"
      :species="props.build.species"
      surface="build-slot"
    />
    <button
      type="button"
      class="focus-visible:ring-ring/50 flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded px-2 text-left outline-none focus-visible:ring-3"
      @click="emit('edit')"
    >
      <span class="flex items-center gap-1.5 font-medium">
        <Sprite
          v-if="spriteStyle === 'inline' && props.build.species"
          :species="props.build.species"
          surface="build-slot"
        />
        <span class="min-w-0 break-words">{{ title }}</span>
      </span>
      <span v-if="props.build.species" class="text-muted-foreground text-sm">
        <template v-if="props.build.item">{{ nameOf('items', props.build.item) }} · </template>
        {{ moveCount === 1 ? '1 move' : `${moveCount} moves` }}
      </span>
      <span v-if="props.error" class="text-destructive text-sm">{{ props.error }}</span>
      <span
        v-for="problem in props.problems"
        :key="problem.message"
        class="flex items-start gap-1.5 text-sm"
        data-testid="build-warning"
      >
        <TriangleAlertIcon class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {{ problem.message }}
      </span>
      <span
        v-for="flag in props.flags"
        :key="flag"
        class="text-muted-foreground flex items-start gap-1.5 text-sm"
        data-testid="read-flag"
      >
        <ScanSearchIcon class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {{ flag }}
      </span>
    </button>

    <DropdownMenuRoot v-if="finePointer">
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

    <template v-else>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        class="size-11"
        :aria-label="`Move Pokémon ${props.index + 1} up`"
        :disabled="props.index === 0"
        @click="emit('reorder', props.index - 1)"
      >
        <ArrowUpIcon aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        class="size-11"
        :aria-label="`Move Pokémon ${props.index + 1} down`"
        :disabled="props.index === props.count - 1"
        @click="emit('reorder', props.index + 1)"
      >
        <ArrowDownIcon aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        class="size-11"
        :aria-label="`Remove Pokémon ${props.index + 1}`"
        @click="emit('remove')"
      >
        <XIcon aria-hidden="true" />
      </Button>
    </template>
  </li>
</template>
