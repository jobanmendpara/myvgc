<script setup lang="ts">
import { InfoIcon, SlidersHorizontalIcon } from '@lucide/vue'
import { movePowerAccuracy, type MovePowerAccuracy, type TypeId } from '@myvgc/core/schema'
import { DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import {
  BADGE_MOVE_TYPE_ICON_SIZE,
  BADGE_TYPE_ICON_SIZE,
  DETAILS_STYLE_LABELS,
  DETAILS_STYLES,
  type DetailsStyle,
  LABELLED_MOVE_TYPE_ICON_SIZE,
  LABELLED_TYPE_ICON_SIZE,
  MOVE_LAYOUT_LABELS,
  MOVE_LAYOUTS,
  MOVE_TYPE_ICON_SIZE,
  TYPE_ICON_STYLE_LABELS,
  TYPE_ICON_STYLES,
} from '@/lib/icons'
import { EDITOR_LAYOUT_LABELS, EDITOR_LAYOUTS, type EditorLayout } from '@/lib/editor-layout'
import { SPRITE_PAGES, SPRITE_STYLE_LABELS, SPRITE_STYLES } from '@/lib/sprites'

// The header's Display options button, on the four pages that show Sprites (DEV-180, DEV-226)
// and the Pokédex's Types page, which offers only its Types layout (DEV-305).
// It opens a dialog, a bottom sheet on a phone, where the User picks the page's Sprite style
// and, on the pages with Pokémon build cards, its Type icon style, Move layout and Details style
// (DEV-306): Device settings kept per page. On Teams, on a wide screen, it also offers the Team builder's Editor
// layout (DEV-304), one for the device. Each choice is previewed, applies at once and leaves the
// dialog open, so the User can make them all; Enter on a choice closes it.
const { page, style, setStyle } = useSpriteStyle()
const {
  page: buildCardPage,
  typeIconStyle,
  moveLayout,
  detailsStyle,
  setTypeIconStyle,
  setMoveLayout,
  setDetailsStyle,
} = useBuildCardDisplay()
const { layout: editorLayout, setLayout: setEditorLayout } = useEditorLayout()
const wide = useWideLayout()
const EDITOR_LAYOUT_HINTS: Record<EditorLayout, string> = {
  'whole-form': 'The Team form beside the editor',
  'slot-rail': 'The slots down the side',
  'slot-strip': 'The slots across the top',
}
// The Pokédex's Types page has no Sprite style, only its Types layout (DEV-305).
const { shown: typesPage } = useTypesLayout()
const open = ref(false)
const title = computed(() =>
  page.value
    ? `Display options for ${SPRITE_PAGES[page.value]}`
    : typesPage.value
      ? 'Display options for Types'
      : undefined,
)

const SAMPLE = { species: 'incineroar', name: 'Incineroar', item: 'Sitrus Berry' }
// Basculegion, Water/Ghost, and its moves.
const SAMPLE_TYPES: TypeId[] = ['water', 'ghost']
const SAMPLE_MOVES: { name: string; type: TypeId; numbers: MovePowerAccuracy }[] = [
  { name: 'Wave Crash', type: 'water', numbers: { power: 120, accuracy: 100 } },
  { name: 'Last Respects', type: 'ghost', numbers: { power: 50, accuracy: 100 } },
]
const DETAILS_STYLE_HINTS: Record<DetailsStyle, string> = {
  'short-card': 'on hover, or tap the name',
  'full-card': 'every detail, with a link to the Pokédex',
  inline: 'one Details button per card',
}
const SAMPLE_DETAILS = {
  short: 'Hits first. First turn out only. 100% flinch chance.',
  full: 'One adjacent Pokémon · Makes contact',
}
const CHOICE =
  'choice-card has-[:focus-visible]:outline-ring flex cursor-pointer gap-2 p-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-solid'
</script>

<template>
  <template v-if="title">
    <Button
      variant="ghost"
      shape="unslanted-flat"
      size="icon"
      :aria-label="title"
      :title="title"
      data-testid="display-options-button"
      @click="open = true"
    >
      <SlidersHorizontalIcon aria-hidden="true" />
    </Button>
    <DialogRoot v-model:open="open">
      <DialogPortal>
        <DialogOverlay class="fixed inset-0 z-40 bg-black/50" />
        <DialogContent
          :aria-describedby="undefined"
          class="overlay-box fixed inset-x-0 bottom-0 z-40 flex max-h-[85dvh] flex-col gap-5 overflow-y-auto p-4 outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[26rem] sm:-translate-x-1/2 sm:-translate-y-1/2"
          data-testid="display-options-dialog"
        >
          <div
            class="bg-secondary -mx-4 -mt-4 flex items-center justify-between gap-3 border-b px-4 py-2"
          >
            <!-- The icon stands for the title; the words are for screen readers. -->
            <DialogTitle class="flex items-center gap-2">
              <SlidersHorizontalIcon class="size-5" aria-hidden="true" />
              <span class="sr-only">{{ title }}</span>
            </DialogTitle>
            <Button
              type="button"
              variant="ghost"
              shape="unslanted-flat"
              size="sm"
              @click="open = false"
              >Close</Button
            >
          </div>

          <TypesLayoutChoices v-if="typesPage" :choice-class="CHOICE" @done="open = false" />

          <fieldset v-if="page" class="flex flex-col gap-2">
            <legend class="mb-2 text-sm font-medium">Sprites</legend>
            <label v-for="value in SPRITE_STYLES" :key="value" :class="[CHOICE, 'flex-col']">
              <input
                type="radio"
                class="sr-only"
                name="sprite-style"
                :value="value"
                :checked="style === value"
                @change="setStyle(value)"
                @keydown.enter.prevent="open = false"
              />
              <span class="text-sm font-medium">{{ SPRITE_STYLE_LABELS[value] }}</span>
              <!-- The same sample in each style, laid out as an Opponent's Team shows it. A
                   Stacked tile is centred in the card, with the held item on a line of its own
                   so its name never splits (DEV-196). -->
              <span
                aria-hidden="true"
                class="flex gap-2 text-sm"
                :class="
                  value === 'stacked-tiles'
                    ? 'w-32 flex-col items-center self-center text-center'
                    : 'items-center'
                "
              >
                <Sprite
                  v-if="value !== 'inline'"
                  :species="SAMPLE.species"
                  surface="opponent-team"
                  :sprite-style="value"
                />
                <span class="flex items-center gap-1">
                  <Sprite
                    v-if="value === 'inline'"
                    :species="SAMPLE.species"
                    surface="opponent-team"
                    sprite-style="inline"
                  />
                  <span
                    >{{ SAMPLE.name }}
                    <span
                      class="text-muted-foreground"
                      :class="{ 'block whitespace-nowrap': value === 'stacked-tiles' }"
                      >@ {{ SAMPLE.item }}</span
                    ></span
                  >
                </span>
              </span>
            </label>
          </fieldset>

          <!-- Statistics has no Pokémon build cards, so only Sprites. -->
          <template v-if="buildCardPage">
            <fieldset class="flex flex-col gap-2">
              <legend class="mb-2 text-sm font-medium">Type icons</legend>
              <label
                v-for="value in TYPE_ICON_STYLES"
                :key="value"
                :class="[CHOICE, 'items-center justify-between']"
              >
                <input
                  type="radio"
                  class="sr-only"
                  name="type-icon-style"
                  :value="value"
                  :checked="typeIconStyle === value"
                  @change="setTypeIconStyle(value)"
                  @keydown.enter.prevent="open = false"
                />
                <span class="text-sm font-medium">{{ TYPE_ICON_STYLE_LABELS[value] }}</span>
                <!-- Basculegion's types and Wave Crash, as the build card shows them. -->
                <span aria-hidden="true" class="flex items-center gap-3">
                  <span v-if="value === 'compact'" class="flex gap-1">
                    <TypeIcon v-for="type in SAMPLE_TYPES" :key="type" :type="type" />
                  </span>
                  <span v-else-if="value === 'badges'" class="flex flex-col gap-1">
                    <TypeIcon
                      v-for="type in SAMPLE_TYPES"
                      :key="type"
                      :type="type"
                      :size="BADGE_TYPE_ICON_SIZE"
                    />
                  </span>
                  <!-- Labelled: placed as the page's Sprite style places it (DEV-244), a row
                       under a Stacked tile's item, else stacked at the top right. -->
                  <span
                    v-else
                    class="flex min-w-0 gap-1"
                    :class="
                      style === 'stacked-tiles' ? 'flex-wrap justify-end' : 'flex-col items-end'
                    "
                  >
                    <TypeIcon
                      v-for="type in SAMPLE_TYPES"
                      :key="type"
                      :type="type"
                      :size="LABELLED_TYPE_ICON_SIZE"
                      labelled
                    />
                  </span>
                  <span class="bg-muted flex w-32 items-stretch overflow-hidden rounded text-sm">
                    <span
                      v-if="value === 'badges'"
                      class="flex items-center bg-black/10 p-1 dark:bg-white/5"
                    >
                      <TypeIcon type="water" :size="BADGE_MOVE_TYPE_ICON_SIZE" />
                    </span>
                    <span class="flex items-center gap-1.5 px-2 py-1 whitespace-nowrap">
                      <TypeIcon
                        v-if="value !== 'badges'"
                        type="water"
                        :size="
                          value === 'labelled' ? LABELLED_MOVE_TYPE_ICON_SIZE : MOVE_TYPE_ICON_SIZE
                        "
                      />
                      Wave Crash
                    </span>
                  </span>
                </span>
              </label>
            </fieldset>

            <fieldset class="flex flex-col gap-2">
              <legend class="mb-2 text-sm font-medium">Moves</legend>
              <label v-for="value in MOVE_LAYOUTS" :key="value" :class="[CHOICE, 'flex-col']">
                <input
                  type="radio"
                  class="sr-only"
                  name="move-layout"
                  :value="value"
                  :checked="moveLayout === value"
                  @change="setMoveLayout(value)"
                  @keydown.enter.prevent="open = false"
                />
                <span class="flex flex-wrap gap-x-1 text-sm">
                  <span class="font-medium">{{ MOVE_LAYOUT_LABELS[value] }}</span>
                  <span class="text-muted-foreground">{{
                    value === 'one-column' ? 'with power and accuracy' : 'more compact'
                  }}</span>
                </span>
                <span
                  aria-hidden="true"
                  class="grid gap-1 text-sm"
                  :class="value === 'one-column' ? 'grid-cols-1' : 'grid-cols-2'"
                >
                  <span
                    v-for="move in SAMPLE_MOVES"
                    :key="move.name"
                    class="bg-muted flex min-w-0 items-center gap-1.5 rounded px-2 py-1 whitespace-nowrap"
                  >
                    <TypeIcon :type="move.type" :size="MOVE_TYPE_ICON_SIZE" />
                    <span class="min-w-0 flex-1 truncate">{{ move.name }}</span>
                    <span
                      v-if="value === 'one-column'"
                      class="text-muted-foreground text-xs tabular-nums"
                      >{{ movePowerAccuracy(move.numbers).short }}</span
                    >
                  </span>
                </span>
              </label>
            </fieldset>

            <fieldset class="flex flex-col gap-2">
              <legend class="mb-2 text-sm font-medium">Details</legend>
              <label v-for="value in DETAILS_STYLES" :key="value" :class="[CHOICE, 'flex-col']">
                <input
                  type="radio"
                  class="sr-only"
                  name="details-style"
                  :value="value"
                  :checked="detailsStyle === value"
                  @change="setDetailsStyle(value)"
                  @keydown.enter.prevent="open = false"
                />
                <span class="flex flex-wrap gap-x-1 text-sm">
                  <span class="font-medium">{{ DETAILS_STYLE_LABELS[value] }}</span>
                  <span class="text-muted-foreground">{{ DETAILS_STYLE_HINTS[value] }}</span>
                </span>
                <!-- Fake Out's details, as each style shows them. -->
                <span
                  v-if="value === 'inline'"
                  aria-hidden="true"
                  class="flex flex-col gap-1 text-sm"
                >
                  <span class="bg-muted flex flex-col rounded px-2 py-1">
                    <span class="flex items-center gap-1.5">
                      <TypeIcon type="normal" :size="MOVE_TYPE_ICON_SIZE" />
                      Fake Out
                    </span>
                    <span class="text-muted-foreground text-xs">{{ SAMPLE_DETAILS.short }}</span>
                  </span>
                  <span class="text-muted-foreground flex items-center gap-1 text-xs">
                    <InfoIcon class="size-3.5" /> Details
                  </span>
                </span>
                <span v-else aria-hidden="true" class="flex items-start gap-2 text-sm">
                  <span class="bg-muted flex shrink-0 items-center gap-1.5 rounded px-2 py-1">
                    <TypeIcon type="normal" :size="MOVE_TYPE_ICON_SIZE" />
                    <span
                      :class="{
                        'underline decoration-dotted underline-offset-2': value === 'full-card',
                      }"
                      >Fake Out</span
                    >
                  </span>
                  <span
                    class="bg-popover flex min-w-0 flex-col gap-0.5 rounded-md border px-2 py-1 text-xs shadow-sm"
                  >
                    <span>{{ SAMPLE_DETAILS.short }}</span>
                    <span v-if="value === 'full-card'" class="text-muted-foreground">{{
                      SAMPLE_DETAILS.full
                    }}</span>
                  </span>
                </span>
              </label>
            </fieldset>
          </template>

          <!-- Teams only, and only where the editor opens in columns: phones always edit in a
               full-screen sheet (DEV-304). -->
          <fieldset v-if="page === 'teams' && wide" class="flex flex-col gap-2">
            <legend class="mb-2 text-sm font-medium">Editor layout</legend>
            <label
              v-for="value in EDITOR_LAYOUTS"
              :key="value"
              :class="[CHOICE, 'items-center justify-between']"
            >
              <input
                type="radio"
                class="sr-only"
                name="editor-layout"
                :value="value"
                :checked="editorLayout === value"
                @change="setEditorLayout(value)"
                @keydown.enter.prevent="open = false"
              />
              <span class="flex flex-col">
                <span class="text-sm font-medium">{{ EDITOR_LAYOUT_LABELS[value] }}</span>
                <span class="text-muted-foreground text-xs">{{ EDITOR_LAYOUT_HINTS[value] }}</span>
              </span>
              <!-- The page in miniature: the slots or the form, the editor, then the entry. -->
              <span aria-hidden="true" class="flex h-12 w-32 shrink-0 flex-col gap-1">
                <span v-if="value === 'slot-strip'" class="flex h-2.5 gap-0.5">
                  <span v-for="tile in 6" :key="tile" class="bg-primary/40 flex-1 rounded-sm" />
                </span>
                <span class="flex flex-1 gap-1">
                  <span
                    v-if="value === 'whole-form'"
                    class="bg-muted-foreground/30 w-10 rounded-sm"
                  />
                  <span v-else-if="value === 'slot-rail'" class="flex w-4 flex-col gap-0.5">
                    <span v-for="tile in 6" :key="tile" class="bg-primary/40 flex-1 rounded-sm" />
                  </span>
                  <span class="border-primary w-10 rounded-sm border-2" />
                  <span class="bg-muted flex-1 rounded-sm" />
                </span>
              </span>
            </label>
          </fieldset>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </template>
</template>
