<script setup lang="ts">
import {
  type LegalityProblem,
  type NameKind,
  searchAbilities,
  searchNames,
  speciesNameOf,
} from '@myvgc/core/schema'
import { InfoIcon } from '@lucide/vue'
import { useEventListener, useMediaQuery } from '@vueuse/core'
import { NO_HOVER_QUERY } from '@/lib/details'
import { SIDE_CARD_WIDTH, sideCardLeft } from '@/lib/side-card'

/**
 * Picks one species, move, item or ability from the names list, which works with no signal
 * once the list is on the device. The model is the Showdown ID (ADR 14); the User sees names.
 * For abilities, `species` puts that species' own abilities first (see `searchAbilities`).
 */
const props = defineProps<{
  id: string
  label: string
  kind: NameKind
  species?: string | null
  placeholder?: string
  error?: string
  /** What's illegal about the choice. These never stop a save (ADR 18). */
  problems?: LegalityProblem[]
}>()
const choice = defineModel<string | null>({ required: true })

const SUGGESTIONS = 8
// Pickers show a 20 px Item icon or Type icon before each name, whatever the page's Type icon
// style (DEV-218).
const PICKER_ICON_SIZE = 20
const names = useChampionsNames()
// A move's type comes from the names list (DEV-222); none until it is known.
const moveType = (move: string) => names.data.value?.moveTypes[move]
const table = computed(() => names.data.value?.[props.kind])
// Never loaded on this device, and the request failed or is waiting for a connection.
const unavailable = computed(
  () => !table.value && (names.isError.value || names.fetchStatus.value === 'paused'),
)
const text = ref('')
const open = ref(false)
const active = ref(0)
const options = computed(() => {
  if (!names.data.value || !table.value) return []
  return props.kind === 'abilities'
    ? searchAbilities(names.data.value, props.species, text.value, SUGGESTIONS)
    : searchNames(table.value, text.value, SUGGESTIONS)
})
watch(options, () => (active.value = 0))

// A move, item or ability shows its details in the page's Details style (DEV-303, DEV-306). The
// chosen one shows them on hover, or on a phone from a tap on its name. In the open list:
// - Short card: the highlighted option's Short card in a pane at the bottom of the list, which
//   follows the mouse and the arrow keys. On a phone, where the pane leaves room for two options
//   fewer, it shows only once the User has typed or moved with the arrow keys; a tap picks at
//   once, so it shows the first match until they move.
// - Full card: with a mouse, the highlighted option's Full card beside the list, outside the build
//   editor, or in the Short card pane when neither side has room; on a phone, an ⓘ on each option
//   shows its short description under it, without picking it.
// - Inline: each option shows its short description under its name.
// None links to the Pokédex entry, which would leave the build being edited.
const detailKind = computed(() => (props.kind === 'species' ? undefined : props.kind))
const activeId = computed(() => options.value[active.value]?.id)
const { detailsStyle } = useBuildCardDisplay()
const noHover = useMediaQuery(NO_HOVER_QUERY)
const pokedex = useChampionsPokedex()
const shortDesc = (id: string) =>
  detailKind.value ? pokedex.data.value?.[detailKind.value][id]?.shortDesc : undefined
const moved = ref(false)
const showsSideCard = computed(() => detailsStyle.value === 'full-card' && !noHover.value)
const showsInfo = computed(() => detailsStyle.value === 'full-card' && noHover.value)
const expandedOption = ref<string | null>(null)
watch(open, (isOpen) => {
  expandedOption.value = null
  // Only on closing: the arrow key that opens the list has already moved.
  if (!isOpen) moved.value = false
})
const showsDesc = (id: string) =>
  detailsStyle.value === 'inline' || (showsInfo.value && expandedOption.value === id)

// The Full card goes to <body> with fixed coordinates, because the build editor's sheet clips
// what overflows it. It sits beside the list (see `sideCardLeft`).
const listbox = useTemplateRef<HTMLElement>('listbox')
const sideCard = ref<{ top: number; left: number } | null>(null)
const noRoomBeside = ref(false)
const showsPane = computed(
  () =>
    (detailsStyle.value === 'short-card' && (!noHover.value || text.value !== '' || moved.value)) ||
    (showsSideCard.value && noRoomBeside.value),
)
function placeSideCard() {
  const rect = listbox.value?.getBoundingClientRect()
  if (!rect || !showsSideCard.value) {
    sideCard.value = null
    noRoomBeside.value = false
    return
  }
  const left = sideCardLeft(rect, window.innerWidth)
  noRoomBeside.value = left === undefined
  sideCard.value = left === undefined ? null : { top: rect.top, left }
}
watch([open, activeId, listbox, showsSideCard], placeSideCard, { flush: 'post' })
useEventListener('resize', placeSideCard, { passive: true })
useEventListener('scroll', placeSideCard, { capture: true, passive: true })

const chosenName = computed(() => {
  if (!choice.value) return undefined
  if (props.kind === 'species') return speciesNameOf(names.data.value, choice.value)
  return table.value?.[choice.value] ?? choice.value
})
const errorId = computed(() => `${props.id}-error`)
const listId = computed(() => `${props.id}-options`)

function pick(index: number) {
  const option = options.value[index]
  if (!option) return
  choice.value = option.id
  open.value = false
  text.value = ''
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') moved.value = true
  if (event.key === 'ArrowDown') {
    open.value = true
    active.value = Math.min(active.value + 1, options.value.length - 1)
  } else if (event.key === 'ArrowUp') {
    active.value = Math.max(active.value - 1, 0)
  } else if (event.key === 'Enter') {
    if (open.value && options.value.length) {
      event.preventDefault()
      pick(active.value)
    }
  } else if (event.key === 'Escape' && open.value) {
    // Closing the list uses the key, so the build editor's column stays open.
    event.preventDefault()
    open.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-2" :data-testid="`${props.id}-field`">
    <Label :for="props.id">{{ props.label }}</Label>
    <div
      v-if="choice"
      class="flex min-h-11 items-center justify-between gap-2 rounded-md border px-3"
      :data-testid="`${props.id}-choice`"
    >
      <span class="flex min-w-0 items-center gap-2">
        <Sprite v-if="props.kind === 'species'" :species="choice" surface="species-picker-choice" />
        <ItemIcon v-else-if="props.kind === 'items'" :item="choice" :size="PICKER_ICON_SIZE" />
        <TypeIcon
          v-else-if="props.kind === 'moves'"
          :type="moveType(choice)"
          :size="PICKER_ICON_SIZE"
        />
        <ShortCardTrigger
          v-if="detailKind"
          :id="choice"
          :kind="detailKind"
          :label="`${chosenName} details`"
          trigger-class="min-w-0 break-words"
          no-link
          >{{ chosenName }}</ShortCardTrigger
        >
        <span v-else class="min-w-0 break-words">{{ chosenName }}</span>
      </span>
      <!-- The accessible name says the field; the visible text stays "Change" (DEV-237). -->
      <Button
        type="button"
        variant="ghost"
        size="sm"
        :aria-label="`Change ${props.label}`"
        @click="choice = null"
        >Change</Button
      >
    </div>
    <p v-else-if="unavailable" class="text-muted-foreground text-sm">
      Couldn't load the list of names. Connect to the internet once and it will be kept on this
      device.
    </p>
    <div v-else class="relative">
      <Input
        :id="props.id"
        v-model="text"
        role="combobox"
        autocomplete="off"
        :placeholder="table ? props.placeholder : 'Loading names…'"
        :disabled="!table"
        :aria-expanded="open"
        :aria-controls="listId"
        aria-autocomplete="list"
        :aria-activedescendant="open && options.length ? `${props.id}-option-${active}` : undefined"
        :aria-invalid="props.error ? true : undefined"
        :aria-describedby="errorId"
        @focus="open = true"
        @input="open = true"
        @keydown="onKeydown"
        @blur="open = false"
      />
      <Teleport to="body">
        <div
          v-if="open && options.length && detailKind && activeId && showsSideCard && sideCard"
          class="bg-popover text-popover-foreground fixed z-[70] rounded-lg border p-3 shadow-lg"
          :style="{
            top: `${sideCard.top}px`,
            left: `${sideCard.left}px`,
            width: `${SIDE_CARD_WIDTH}px`,
          }"
          data-testid="picker-full-card"
        >
          <ShortCard :id="activeId" :kind="detailKind" no-link full />
        </div>
      </Teleport>
      <ul
        v-if="open && options.length"
        :id="listId"
        ref="listbox"
        role="listbox"
        class="bg-popover absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-md border p-1 shadow-md"
      >
        <li
          v-for="(option, index) in options"
          :id="`${props.id}-option-${index}`"
          :key="option.id"
          role="option"
          :aria-selected="index === active"
          class="flex min-h-11 cursor-pointer items-center gap-2 rounded px-3 py-1 text-sm aria-selected:bg-muted"
          @mousedown.prevent="pick(index)"
          @mouseenter="active = index"
        >
          <Sprite
            v-if="props.kind === 'species'"
            :species="option.id"
            surface="species-picker-option"
          />
          <ItemIcon v-else-if="props.kind === 'items'" :item="option.id" :size="PICKER_ICON_SIZE" />
          <TypeIcon
            v-else-if="props.kind === 'moves'"
            :type="moveType(option.id)"
            :size="PICKER_ICON_SIZE"
          />
          <span class="flex min-w-0 flex-1 flex-col">
            <span>{{ option.name }}</span>
            <span
              v-if="detailKind && showsDesc(option.id) && shortDesc(option.id)"
              class="text-muted-foreground text-xs"
              :class="{ 'line-clamp-2': detailsStyle === 'inline' }"
              data-testid="picker-option-description"
              >{{ shortDesc(option.id) }}</span
            >
          </span>
          <!-- Full card, on a phone: shows the description without picking the option. -->
          <button
            v-if="detailKind && showsInfo"
            type="button"
            tabindex="-1"
            class="text-muted-foreground -my-1 -mr-3 shrink-0 self-stretch px-3"
            :aria-label="`${option.name} details`"
            :aria-expanded="expandedOption === option.id"
            data-testid="picker-option-info"
            @mousedown.prevent.stop
            @click.stop="expandedOption = expandedOption === option.id ? null : option.id"
          >
            <InfoIcon class="size-4" aria-hidden="true" />
          </button>
        </li>
        <li
          v-if="detailKind && activeId && showsPane"
          role="presentation"
          class="bg-popover sticky -bottom-1 -mx-1 -mb-1 border-t p-3"
          data-testid="picker-details"
          @mousedown.prevent
        >
          <ShortCard :id="activeId" :kind="detailKind" no-link />
        </li>
      </ul>
    </div>
    <p v-if="props.error" :id="errorId" class="text-destructive text-sm">{{ props.error }}</p>
    <LegalityWarnings v-if="props.problems?.length" :problems="props.problems" />
  </div>
</template>
