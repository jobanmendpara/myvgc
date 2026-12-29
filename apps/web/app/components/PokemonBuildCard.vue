<script setup lang="ts">
import { InfoIcon } from '@lucide/vue'
import {
  type LegalityProblem,
  moveProblems,
  movePowerAccuracy,
  type NamedPokemonBuild,
  STAT_IDS,
  STAT_LABELS,
  wholeBuildProblems,
} from '@myvgc/core/schema'
import {
  BADGE_MOVE_TYPE_ICON_SIZE,
  BADGE_TYPE_ICON_SIZE,
  LABELLED_MOVE_TYPE_ICON_SIZE,
  LABELLED_TYPE_ICON_SIZE,
  LARGE_ITEM_ICON_SIZE,
  MOVE_TYPE_ICON_SIZE,
  STACKED_BADGE_TYPE_ICON_SIZE,
} from '@/lib/icons'

const props = defineProps<{ build: NamedPokemonBuild; problems?: LegalityProblem[] }>()

const title = computed(() =>
  props.build.nickname
    ? `${props.build.nickname} (${props.build.names.species})`
    : props.build.names.species,
)
// Each move's problems show by that move; the rest below the build.
const buildWarnings = computed(() => wholeBuildProblems(props.problems ?? []))
const moveWarnings = computed(() =>
  props.build.names.moves.map((_, index) => moveProblems(props.problems ?? [], index)),
)
// Shown only once something about the spread is known, so a partly known Opponent's build
// doesn't show stat values as if they were real.
const spreadKnown = computed(
  () => Boolean(props.build.nature) || STAT_IDS.some((stat) => props.build.statPoints[stat] > 0),
)
const values = useStatValues(() => props.build)
const { style: spriteStyle } = useSpriteStyle()
const { typeIconStyle, moveLayout, detailsStyle } = useBuildCardDisplay()
// The Inline Details style: one Details button at the bottom shows, inside the card, the item's
// and ability's short descriptions, the Type matchups and each move's short description
// (DEV-306).
const inline = computed(() => detailsStyle.value === 'inline')
const detailsOpen = ref(false)
const pokedex = useChampionsPokedex()
const shortDesc = (kind: 'moves' | 'items' | 'abilities', id: string | null | undefined) =>
  id ? pokedex.data.value?.[kind][id]?.shortDesc : undefined
const detailsId = useId()
const stacked = computed(() => spriteStyle.value === 'stacked-tiles')
const badges = computed(() => typeIconStyle.value === 'badges')
// Labelled pills go in a row under the item with Stacked tiles, and stacked at the top right
// with Inline and Leading slot (DEV-244).
const labelled = computed(() => typeIconStyle.value === 'labelled')
const labelledUnderItem = computed(() => labelled.value && stacked.value)
const itemUnderPills = computed(
  () =>
    labelled.value &&
    spriteStyle.value === 'leading-slot' &&
    Boolean(props.build.names.item) &&
    types.value.length > 0,
)
const moveTypeIconSize = computed(() =>
  typeIconStyle.value === 'labelled' ? LABELLED_MOVE_TYPE_ICON_SIZE : MOVE_TYPE_ICON_SIZE,
)

// Types and power/accuracy come from the names list (DEV-222); until it has loaded, the build
// shows no Type icons and each move a gap where its Type icon goes. Power and accuracy read by
// the same rule as the move's Pokédex entry (DEV-354), and show only for damaging moves.
const names = useChampionsNames()
const types = computed(() => names.data.value?.typesBySpecies[props.build.species] ?? [])
const typesLabel = computed(() => `${props.build.names.species}'s Type matchups`)
const moveRows = computed(() =>
  props.build.names.moves.map((name, index) => {
    const id = props.build.moves[index] ?? ''
    const powerAccuracy = names.data.value?.powerAndAccuracy[id]
    return {
      name,
      id,
      type: names.data.value?.moveTypes[id],
      powerAccuracy: powerAccuracy && movePowerAccuracy(powerAccuracy),
    }
  }),
)
</script>

<template>
  <article class="bg-card flex flex-col gap-3 rounded-lg border p-4" data-testid="pokemon-build">
    <!-- Inline: the Sprite before the title. Leading slot: a slot left of the title and item.
         Stacked tiles: in the top-right corner. The Type icons show in the page's Type icon
         style (DEV-218, DEV-226): Compact, a row at the top right, under a Stacked tile's
         Sprite; Badges, a column at the top right, or over a Stacked tile's bottom-right corner;
         Labelled, pills stacked at the top right, or in a row under a Stacked tile's item
         (DEV-244). With Leading slot the item runs under the pills, so a long item name keeps
         the width right of the Sprite and stays on one line: the header turns into a grid, and
         the wrappers step aside (`contents`) so the Sprite, title and item are its cells. -->
    <header
      class="bg-secondary -mx-4 -mt-4 rounded-t-[2px] border-b px-4 py-2.5"
      :class="
        itemUnderPills
          ? 'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5'
          : [
              'flex justify-between gap-3',
              spriteStyle === 'leading-slot' ? 'items-center' : 'items-start',
            ]
      "
    >
      <div :class="itemUnderPills ? 'contents' : 'flex min-w-0 items-center gap-3'">
        <Sprite
          v-if="spriteStyle === 'leading-slot'"
          :class="{ 'row-span-2': itemUnderPills }"
          :species="build.species"
          surface="build-card"
        />
        <div :class="itemUnderPills ? 'contents' : 'flex min-w-0 flex-col gap-0.5'">
          <h2
            class="flex items-center gap-1.5 text-xl leading-tight"
            :class="{ 'col-start-2 row-start-1 min-w-0': itemUnderPills }"
          >
            <Sprite v-if="spriteStyle === 'inline'" :species="build.species" surface="build-card" />
            <span class="min-w-0 break-words"
              >{{ title }}
              <span v-if="build.gender" class="text-muted-foreground font-normal"
                >({{ build.gender }})</span
              ></span
            >
          </h2>
          <!-- Badges: the Item icon takes the place of the @, which stays when there's no icon
               to show. -->
          <p
            v-if="build.names.item"
            class="text-muted-foreground flex items-center gap-1 text-sm"
            :class="{ 'col-span-2 col-start-2 row-start-2 min-w-0': itemUnderPills }"
          >
            <span v-if="!(badges && build.item)">@</span>
            <ItemIcon
              v-if="build.item"
              :item="build.item"
              :size="typeIconStyle === 'compact' ? undefined : LARGE_ITEM_ICON_SIZE"
            />
            <span
              :class="labelled ? 'min-w-0 truncate whitespace-nowrap' : 'min-w-0'"
              data-testid="build-item"
              ><ShortCardTrigger
                :id="build.item"
                in-build-card
                kind="items"
                :label="`${build.names.item} details`"
                :trigger-class="labelled ? 'min-w-0 truncate' : undefined"
                >{{ build.names.item }}</ShortCardTrigger
              ></span
            >
          </p>
          <div
            v-if="labelledUnderItem && types.length"
            class="mt-1 flex flex-wrap gap-1"
            data-testid="build-types"
          >
            <ShortCardTrigger
              in-build-card
              kind="types"
              :types="types"
              :label="typesLabel"
              trigger-class="flex flex-wrap gap-1"
            >
              <TypeIcon
                v-for="type in types"
                :key="type"
                :type="type"
                :size="LABELLED_TYPE_ICON_SIZE"
                labelled
              />
            </ShortCardTrigger>
          </div>
        </div>
      </div>
      <div v-if="badges && stacked" class="relative shrink-0">
        <Sprite :species="build.species" surface="build-card" />
        <div
          v-if="types.length"
          class="absolute -right-1 -bottom-1 flex gap-0.5"
          data-testid="build-types"
        >
          <ShortCardTrigger
            in-build-card
            kind="types"
            :types="types"
            :label="typesLabel"
            trigger-class="flex gap-0.5"
            tap-to-open
          >
            <TypeIcon
              v-for="type in types"
              :key="type"
              :type="type"
              :size="STACKED_BADGE_TYPE_ICON_SIZE"
              no-title
            />
          </ShortCardTrigger>
        </div>
      </div>
      <div
        v-else-if="badges && types.length"
        class="flex shrink-0 flex-col gap-1"
        data-testid="build-types"
      >
        <ShortCardTrigger
          in-build-card
          kind="types"
          :types="types"
          :label="typesLabel"
          trigger-class="flex flex-col gap-1"
        >
          <TypeIcon
            v-for="type in types"
            :key="type"
            :type="type"
            :size="BADGE_TYPE_ICON_SIZE"
            no-title
          />
        </ShortCardTrigger>
      </div>
      <div
        v-else-if="labelled && !stacked && types.length"
        class="flex shrink-0 flex-col items-end gap-1"
        :class="{ 'col-start-3 row-start-1 self-start': itemUnderPills }"
        data-testid="build-types"
      >
        <ShortCardTrigger
          in-build-card
          kind="types"
          :types="types"
          :label="typesLabel"
          trigger-class="flex flex-col items-end gap-1"
        >
          <TypeIcon
            v-for="type in types"
            :key="type"
            :type="type"
            :size="LABELLED_TYPE_ICON_SIZE"
            labelled
          />
        </ShortCardTrigger>
      </div>
      <div
        v-else-if="stacked || (typeIconStyle === 'compact' && types.length)"
        class="flex shrink-0 flex-col items-end gap-1"
      >
        <Sprite v-if="stacked" :species="build.species" surface="build-card" />
        <div
          v-if="typeIconStyle === 'compact' && types.length"
          class="flex gap-1"
          data-testid="build-types"
        >
          <ShortCardTrigger
            in-build-card
            kind="types"
            :types="types"
            :label="typesLabel"
            trigger-class="flex gap-1"
          >
            <TypeIcon v-for="type in types" :key="type" :type="type" no-title />
          </ShortCardTrigger>
        </div>
      </div>
    </header>

    <!-- Each value stays on one line: one that can't fit beside its label moves under it,
         still at the right (DEV-223). -->
    <dl class="flex flex-col gap-y-1 text-sm">
      <div v-if="build.names.ability" class="flex flex-wrap justify-between gap-x-3">
        <dt class="text-muted-foreground whitespace-nowrap">Ability</dt>
        <dd class="ml-auto whitespace-nowrap">
          <ShortCardTrigger
            :id="build.ability"
            in-build-card
            kind="abilities"
            :label="`${build.names.ability} details`"
            >{{ build.names.ability }}</ShortCardTrigger
          >
        </dd>
      </div>
      <div v-if="build.names.nature" class="flex flex-wrap justify-between gap-x-3">
        <dt class="text-muted-foreground whitespace-nowrap">Stat Alignment</dt>
        <dd class="ml-auto whitespace-nowrap">{{ build.names.nature }}</dd>
      </div>
    </dl>

    <!-- Inline: the item's and ability's short descriptions and the Type matchups, from the
         Details button below. -->
    <div
      v-if="
        inline &&
        detailsOpen &&
        (shortDesc('items', build.item) || shortDesc('abilities', build.ability) || types.length)
      "
      :id="detailsId"
      class="bg-muted/50 flex flex-col gap-2 rounded-md p-2 text-xs"
      data-testid="build-inline-details"
    >
      <p v-if="shortDesc('items', build.item)">
        <span class="font-medium">{{ build.names.item }}:</span>
        <span class="text-muted-foreground ml-1">{{ shortDesc('items', build.item) }}</span>
      </p>
      <p v-if="shortDesc('abilities', build.ability)">
        <span class="font-medium">{{ build.names.ability }}:</span>
        <span class="text-muted-foreground ml-1">{{ shortDesc('abilities', build.ability) }}</span>
      </p>
      <div v-if="types.length" class="flex flex-col gap-1">
        <p class="text-muted-foreground font-medium">Damage taken</p>
        <TypeMatchupsList :types="types" :size="18" />
      </div>
    </div>

    <!-- A Type icon before each move's name, which stays on one line; in Badges it sits in a
         shaded block on the row's left edge. One column shows power/accuracy at the right; Two
         columns shows it under the name, which is cut with "…" when it doesn't fit, the whole
         name in its Short card (DEV-226, DEV-303, DEV-421). Each name, the item, the ability and the Type icons show
         their details in the page's Details style (DEV-306). -->
    <ul
      v-if="moveRows.length"
      class="-mx-4 grid border-t text-sm"
      :class="moveLayout === 'one-column' ? 'grid-cols-1' : 'grid-cols-2'"
      aria-label="Moves"
    >
      <li
        v-for="(move, index) in moveRows"
        :key="index"
        class="flex min-w-0 flex-col gap-1 border-b"
        :class="[
          badges ? 'overflow-hidden' : 'px-4 py-1.5',
          { 'odd:border-r': moveLayout === 'two-columns' },
        ]"
      >
        <span class="flex items-stretch gap-1.5">
          <span
            v-if="badges"
            class="flex shrink-0 items-center bg-black/10 p-1 dark:bg-white/5"
            data-testid="move-type-badge"
          >
            <TypeIcon :type="move.type" :size="BADGE_MOVE_TYPE_ICON_SIZE" />
          </span>
          <TypeIcon v-else class="self-center" :type="move.type" :size="moveTypeIconSize" />
          <span class="flex min-w-0 flex-1 items-center gap-1.5" :class="{ 'py-1 pr-2': badges }">
            <span class="flex min-w-0 flex-1 flex-col">
              <span class="flex min-w-0 whitespace-nowrap"
                ><ShortCardTrigger
                  :id="move.id"
                  in-build-card
                  kind="moves"
                  :label="`${move.name} details`"
                  trigger-class="min-w-0 truncate"
                  >{{ move.name }}</ShortCardTrigger
                ></span
              >
              <span
                v-if="moveLayout === 'two-columns' && move.powerAccuracy"
                class="text-muted-foreground text-xs whitespace-nowrap tabular-nums"
                :aria-label="move.powerAccuracy.label"
                data-testid="move-power-accuracy"
                >{{ move.powerAccuracy.short }}</span
              >
            </span>
            <span
              v-if="moveLayout === 'one-column' && move.powerAccuracy"
              class="text-muted-foreground shrink-0 text-xs tabular-nums"
              :aria-label="move.powerAccuracy.label"
              data-testid="move-power-accuracy"
              >{{ move.powerAccuracy.short }}</span
            >
          </span>
        </span>
        <p
          v-if="inline && detailsOpen && shortDesc('moves', move.id)"
          class="text-muted-foreground text-xs"
          :class="{ 'px-2 pb-1': badges }"
          data-testid="move-inline-details"
        >
          {{ shortDesc('moves', move.id) }}
        </p>
        <LegalityWarnings
          v-if="moveWarnings[index]?.length"
          :class="{ 'px-2 pb-1': badges }"
          :problems="moveWarnings[index]!"
        />
      </li>
    </ul>

    <div v-if="spreadKnown">
      <h3 class="text-muted-foreground mb-1 text-xs tracking-[0.07em]">Stats</h3>
      <dl class="grid grid-cols-6 gap-1 text-center text-sm">
        <div
          v-for="stat in STAT_IDS"
          :key="stat"
          class="border-t-2 py-1"
          :data-testid="`stat-${stat}`"
        >
          <!-- The ▲ or ▼ stays beside the label on one line (DEV-212). A stat box can be under
               30 px wide inside, so the box has no side padding, there's only a hairline gap
               and the mark is drawn a little smaller than the label. -->
          <dt
            class="text-muted-foreground flex items-center justify-center gap-px text-xs tracking-normal whitespace-nowrap"
          >
            {{ STAT_LABELS[stat]
            }}<StatAlignmentMark
              class="text-[0.625rem]"
              :stat-alignment="build.nature"
              :stat="stat"
            />
          </dt>
          <dd class="font-heading text-lg leading-tight font-bold tabular-nums">
            {{ values?.[stat] ?? '—' }}
          </dd>
          <dd
            class="text-muted-foreground text-xs tabular-nums"
            :aria-label="`${build.statPoints[stat]} Stat Points`"
          >
            {{ build.statPoints[stat] }}
          </dd>
        </div>
      </dl>
    </div>

    <LegalityWarnings v-if="buildWarnings.length" :problems="buildWarnings" />

    <button
      v-if="inline"
      type="button"
      class="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 -mb-1 flex items-center gap-1 self-start rounded-sm text-xs outline-none focus-visible:ring-3"
      :aria-expanded="detailsOpen"
      :aria-controls="detailsOpen ? detailsId : undefined"
      data-testid="build-details-button"
      @click="detailsOpen = !detailsOpen"
    >
      <InfoIcon class="size-3.5" aria-hidden="true" />
      {{ detailsOpen ? 'Hide details' : 'Details' }}
    </button>
  </article>
</template>
