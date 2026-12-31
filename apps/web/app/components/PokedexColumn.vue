<script setup lang="ts">
import {
  ITEM_CATEGORIES,
  type ItemFilter,
  MOVE_CATEGORIES,
  type MoveCategory,
  searchNames,
  searchPokedexItems,
  searchPokedexMoves,
  searchPokedexSpecies,
  togglePickedType,
  type TypeId,
  TYPES,
} from '@myvgc/core/schema'
import type { PokedexTabKind } from '@/composables/usePokedexTab'
import { MOVE_TYPE_ICON_SIZE, TYPE_COLOURS } from '@/lib/icons'
import { focus } from '@/lib/list-style-look'
import {
  pokedexAbilityPath,
  pokedexItemPath,
  pokedexMovePath,
  pokedexPath,
  pokedexSpeciesPath,
  pokedexTypesPath,
} from '@/lib/paths'

// The Pokédex's list, as ListDetail's `#list`, laid out like ListColumn: a header with the title
// and the tabs (Pokémon, Moves, Items, Abilities), then the open tab's search, filters and rows
// (PokedexTab), which look like the Compact List style's. It has no List style of its own, so it
// isn't a ListColumn. On wide screens it is a 24 rem column whose header stays put while the rows
// scroll. Types is a tab that opens the Types page beside the column, or as its own page on a
// phone, while the column keeps the open tab's rows; any other tab then leads back to the
// Pokédex. It reads the names list on the device, so it works with no signal; the filters that
// need the Pokédex's details wait for them.
defineProps<{ wide: boolean }>()

const names = useChampionsNames()
const pokedex = useChampionsPokedex()
const route = useRoute()

const TABS = POKEDEX_TABS

// The open tab, and each tab's search and filters, last for the session, like a list's search
// (useListSearch), so they survive opening an entry and going Back on a phone.
const tab = usePokedexTab()
// Opening an entry, from its row or from another entry, opens its tab.
watch(
  () => route.path,
  (path) => {
    const kind = TABS.find(({ kind }) => path.startsWith(`${pokedexPath}/${kind}/`))?.kind
    if (kind) tab.value = kind
  },
  { immediate: true },
)

const tabButtons = useTemplateRef<HTMLButtonElement[]>('tabButtons')
// The tabs take the arrow keys, Home and End, as a tab list does.
function moveTab(event: KeyboardEvent) {
  const at = TABS.findIndex(({ kind }) => kind === tab.value)
  const next = {
    ArrowRight: (at + 1) % TABS.length,
    ArrowLeft: (at - 1 + TABS.length) % TABS.length,
    Home: 0,
    End: TABS.length - 1,
  }[event.key]
  if (next === undefined) return
  event.preventDefault()
  tab.value = TABS[next]!.kind
  tabButtons.value?.[next]?.focus()
}

// The Types page, or a type's entry opened from it.
const onTypes = computed(() => {
  const path = route.path.replace(/\/$/, '')
  return path === pokedexTypesPath || path.startsWith(`${pokedexTypesPath}/`)
})
const tabClass = (current: boolean) =>
  current
    ? 'border-b-primary text-foreground font-bold'
    : 'border-b-transparent text-muted-foreground hover:text-foreground'
function openTab(kind: PokedexTabKind) {
  tab.value = kind
  if (onTypes.value) navigateTo(pokedexPath)
}

const speciesQuery = useState('pokedex-species-query', () => '')
// Like the Types page's picks, the type filter lasts for the browser tab's session.
const speciesTypes = usePickedTypes(PICKED_TYPES_KEYS.speciesFilter)
const speciesRows = computed(() =>
  names.data.value
    ? searchPokedexSpecies(names.data.value, speciesQuery.value, speciesTypes.value)
    : [],
)

const moveQuery = useState('pokedex-moves-query', () => '')
const moveType = useState<TypeId | undefined>('pokedex-moves-type', () => undefined)
const moveCategory = useState<MoveCategory | undefined>('pokedex-moves-category', () => undefined)
const moveRows = computed(() =>
  names.data.value
    ? searchPokedexMoves(names.data.value, pokedex.data.value, moveQuery.value, {
        type: moveType.value,
        category: moveCategory.value,
      })
    : [],
)
const moveFilterNote = computed(() =>
  [
    moveType.value ? ' of the picked type' : '',
    moveCategory.value ? ` in the ${moveCategory.value} category` : '',
  ].join(''),
)

const itemQuery = useState('pokedex-items-query', () => '')
const itemFilter = useState<ItemFilter>('pokedex-items-filter', () => 'all')
const ITEM_FILTERS: ItemFilter[] = ['all', ...ITEM_CATEGORIES]
const itemRows = computed(() =>
  names.data.value
    ? searchPokedexItems(names.data.value, pokedex.data.value, itemQuery.value, itemFilter.value)
    : [],
)

const abilityQuery = useState('pokedex-abilities-query', () => '')
const abilityRows = computed(() =>
  names.data.value ? searchNames(names.data.value.abilities, abilityQuery.value) : [],
)

/** A filter chip's look, picked or not. */
const chip = (picked: boolean) => [
  focus,
  'slant font-heading px-2.5 py-0.5 text-[0.85rem] font-semibold tracking-[0.06em] uppercase disabled:opacity-50',
  picked ? 'text-background [--slant:var(--foreground)]' : '',
]
/** A type filter button's look, picked or not, when `any` type is picked. */
const typeButton = (picked: boolean, any: boolean) => [
  focus,
  'slant flex h-7 items-center justify-center px-1 transition-opacity',
  picked ? '[--slant-line:3px]' : any ? 'opacity-45 hover:opacity-100' : '',
]
</script>

<template>
  <div :class="wide ? 'flex min-h-0 w-96 flex-1 flex-col' : 'flex flex-col gap-4'">
    <div class="flex flex-col gap-3" :class="wide ? 'shrink-0 p-3' : ''">
      <h1 :class="wide ? 'text-lg font-semibold' : 'page-title'">Pokédex</h1>
      <!-- Types opens a page rather than a panel, so it is a link beside the tablist, in the same bar. -->
      <div class="nav-label flex border-b-[1.5px] text-[0.95rem]">
        <div role="tablist" aria-label="Pokédex" class="flex flex-[4]" @keydown="moveTab">
          <button
            v-for="{ kind, label } in TABS"
            :id="`pokedex-tab-${kind}`"
            ref="tabButtons"
            :key="kind"
            type="button"
            role="tab"
            :aria-selected="!onTypes && tab === kind"
            :aria-controls="tab === kind ? `pokedex-panel-${kind}` : undefined"
            :tabindex="tab === kind ? 0 : -1"
            class="min-h-10 flex-1 border-b-4 px-1 uppercase whitespace-nowrap"
            :class="[focus, tabClass(!onTypes && tab === kind)]"
            @click="openTab(kind)"
          >
            {{ label }}
          </button>
        </div>
        <NuxtLink
          :to="pokedexTypesPath"
          class="flex min-h-10 flex-1 items-center justify-center border-b-4 px-1"
          :class="[focus, tabClass(onTypes)]"
          :aria-current="onTypes ? 'page' : undefined"
        >
          Types
        </NuxtLink>
      </div>
    </div>

    <PokedexTab
      v-if="tab === 'species'"
      v-model:query="speciesQuery"
      :wide="wide"
      kind="species"
      search-label="Find a Pokémon"
      :rows="speciesRows"
      :to="pokedexSpeciesPath"
      noun="Pokémon"
      :filter-note="speciesTypes.length ? ' with the picked types' : ''"
      clear-label="Clear search and types"
      @clear="((speciesQuery = ''), (speciesTypes = []))"
    >
      <template #filters>
        <div
          role="group"
          aria-label="Filter by type, up to two"
          class="flex flex-wrap gap-1"
          data-testid="pokedex-type-filter"
        >
          <button
            v-for="type in TYPES"
            :key="type.id"
            type="button"
            :style="{ '--slant': TYPE_COLOURS[type.id] }"
            :class="typeButton(speciesTypes.includes(type.id), speciesTypes.length > 0)"
            :aria-pressed="speciesTypes.includes(type.id)"
            @click="speciesTypes = togglePickedType(speciesTypes, type.id)"
          >
            <TypeIcon :type="type.id" />
          </button>
        </div>
      </template>
      <template #row="{ row }">
        <span class="flex min-w-0 items-center gap-2">
          <Sprite :species="row.id" surface="pokedex-row" />
          <span class="truncate font-medium">{{ row.name }}</span>
        </span>
        <span class="flex shrink-0 gap-0.5">
          <TypeIcon
            v-for="type in names.data.value?.typesBySpecies[row.id]"
            :key="type"
            :type="type"
          />
        </span>
      </template>
    </PokedexTab>

    <PokedexTab
      v-else-if="tab === 'moves'"
      v-model:query="moveQuery"
      :wide="wide"
      kind="moves"
      details="moves"
      search-label="Find a move"
      :rows="moveRows"
      :to="pokedexMovePath"
      noun="moves"
      :filter-note="moveFilterNote"
      clear-label="Clear search and filters"
      @clear="((moveQuery = ''), (moveType = undefined), (moveCategory = undefined))"
    >
      <template #filters>
        <div
          role="group"
          aria-label="Filter by type"
          class="flex flex-wrap gap-1"
          data-testid="pokedex-move-type-filter"
        >
          <button
            v-for="type in TYPES"
            :key="type.id"
            type="button"
            :style="{ '--slant': TYPE_COLOURS[type.id] }"
            :class="typeButton(moveType === type.id, moveType !== undefined)"
            :aria-pressed="moveType === type.id"
            @click="moveType = moveType === type.id ? undefined : type.id"
          >
            <TypeIcon :type="type.id" />
          </button>
        </div>
        <div role="group" aria-label="Filter by category" class="flex flex-wrap gap-1">
          <button
            type="button"
            :class="chip(!moveCategory)"
            :aria-pressed="!moveCategory"
            @click="moveCategory = undefined"
          >
            All
          </button>
          <button
            v-for="category in MOVE_CATEGORIES"
            :key="category"
            type="button"
            :class="chip(moveCategory === category)"
            :aria-pressed="moveCategory === category"
            :disabled="!pokedex.data.value"
            @click="moveCategory = category"
          >
            {{ category }}
          </button>
        </div>
      </template>
      <template #row="{ row }">
        <span class="flex min-w-0 items-center gap-2">
          <TypeIcon :type="names.data.value?.moveTypes[row.id]" :size="MOVE_TYPE_ICON_SIZE" />
          <span class="truncate font-medium">{{ row.name }}</span>
        </span>
        <MoveCategoryBadge
          v-if="pokedex.data.value?.moves[row.id]"
          :category="pokedex.data.value.moves[row.id]!.category"
        />
      </template>
    </PokedexTab>

    <PokedexTab
      v-else-if="tab === 'items'"
      v-model:query="itemQuery"
      :wide="wide"
      kind="items"
      details="items"
      search-label="Find an item"
      :rows="itemRows"
      :to="pokedexItemPath"
      noun="items"
      :filter-note="itemFilter === 'all' ? '' : ` in the ${itemFilter} category`"
      clear-label="Clear search and filter"
      @clear="((itemQuery = ''), (itemFilter = 'all'))"
    >
      <template #filters>
        <div role="group" aria-label="Filter items" class="flex flex-wrap gap-1">
          <button
            v-for="filter in ITEM_FILTERS"
            :key="filter"
            type="button"
            :class="chip(itemFilter === filter)"
            :aria-pressed="itemFilter === filter"
            :disabled="filter !== 'all' && !pokedex.data.value"
            @click="itemFilter = filter"
          >
            {{ filter === 'all' ? 'All' : filter }}
          </button>
        </div>
      </template>
      <template #row="{ row }">
        <span class="flex min-w-0 items-center gap-2">
          <ItemIcon :item="row.id" />
          <span class="truncate font-medium">{{ row.name }}</span>
        </span>
      </template>
    </PokedexTab>

    <PokedexTab
      v-else
      v-model:query="abilityQuery"
      :wide="wide"
      kind="abilities"
      details="abilities"
      search-label="Find an ability"
      :rows="abilityRows"
      :to="pokedexAbilityPath"
      noun="abilities"
      filter-note=""
      clear-label="Clear search"
      @clear="abilityQuery = ''"
    >
      <template #row="{ row }">
        <span class="flex min-w-0 flex-col gap-0.5">
          <span class="truncate font-medium">{{ row.name }}</span>
          <span
            v-if="pokedex.data.value?.abilities[row.id]"
            class="text-muted-foreground line-clamp-2 text-xs font-normal"
            >{{ pokedex.data.value.abilities[row.id]!.shortDesc }}</span
          >
        </span>
      </template>
    </PokedexTab>
  </div>
</template>
