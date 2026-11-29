<script setup lang="ts">
import { searchPokedexSpecies, type TypeId, TYPES } from '@myvgc/core/schema'
import { pokedexSpeciesPath } from '@/lib/paths'

// The Pokédex's list, as ListDetail's `#list`, laid out like ListColumn: a header with the title,
// the tabs and the tab's search, then its rows. On wide screens it is a 24 rem column whose header
// stays put while the rows scroll. Only the Pokémon tab exists so far: Moves, Items, Abilities and
// Types join it later (DEV-299, DEV-301). It reads the names list on the device, so it works with
// no signal.
defineProps<{ wide: boolean }>()

const names = useChampionsNames()
const route = useRoute()

// Both last for the session, like a list's search (useListSearch), so they survive opening an
// entry and going Back on a phone.
const query = useState('pokedex-species-query', () => '')
const types = useState<TypeId[]>('pokedex-species-types', () => [])

/** Picks a type, or unpicks it. A third type replaces the first one picked. */
function toggleType(type: TypeId) {
  types.value = types.value.includes(type)
    ? types.value.filter((picked) => picked !== type)
    : [...types.value.slice(-1), type]
}

const rows = computed(() =>
  names.data.value ? searchPokedexSpecies(names.data.value, query.value, types.value) : [],
)
const filtering = computed(() => query.value.trim() !== '' || types.value.length > 0)
function clearFilters() {
  query.value = ''
  types.value = []
}

const focus = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
</script>

<template>
  <div :class="wide ? 'flex min-h-0 w-96 flex-1 flex-col' : 'flex flex-col gap-4'">
    <div class="flex flex-col gap-3" :class="wide ? 'shrink-0 border-b p-3' : ''">
      <h1 :class="wide ? 'text-lg font-semibold' : 'text-2xl font-semibold'">Pokédex</h1>
      <div
        role="tablist"
        aria-label="Pokédex"
        class="bg-muted flex gap-0.5 rounded-lg p-0.5 text-sm"
      >
        <button
          id="pokedex-tab-species"
          type="button"
          role="tab"
          aria-selected="true"
          aria-controls="pokedex-panel-species"
          class="bg-background flex-1 rounded-md px-2 py-1 font-medium shadow-sm"
          :class="focus"
        >
          Pokémon
        </button>
      </div>
      <div
        id="pokedex-panel-species"
        role="tabpanel"
        aria-labelledby="pokedex-tab-species"
        class="flex flex-col gap-3"
      >
        <Label for="pokedex-search-species" class="sr-only">Find a Pokémon</Label>
        <Input
          id="pokedex-search-species"
          v-model="query"
          type="search"
          autocomplete="off"
          placeholder="Find a Pokémon"
        />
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
            class="rounded-[26%] p-0.5 transition-opacity"
            :class="[
              focus,
              types.includes(type.id)
                ? 'ring-primary ring-2'
                : types.length
                  ? 'opacity-40 hover:opacity-100'
                  : '',
            ]"
            :aria-pressed="types.includes(type.id)"
            @click="toggleType(type.id)"
          >
            <TypeIcon :type="type.id" />
          </button>
        </div>
      </div>
    </div>

    <div :class="{ 'min-h-0 flex-1 overflow-y-auto pb-16': wide }">
      <p
        v-if="!names.data.value && names.isPending.value"
        class="text-muted-foreground p-3 text-sm"
      >
        Loading…
      </p>
      <div v-else-if="!names.data.value" :class="{ 'p-2': wide }">
        <Alert variant="destructive" role="alert">
          <AlertDescription
            >Couldn't load the Pokédex. Check your connection and try again.</AlertDescription
          >
        </Alert>
      </div>
      <div
        v-else-if="rows.length === 0"
        class="flex flex-col items-start gap-3"
        :class="wide ? 'p-3 text-sm' : ''"
        data-testid="list-no-matches"
      >
        <p class="text-muted-foreground">No Pokémon match.</p>
        <Button v-if="filtering" variant="outline" size="sm" @click="clearFilters">
          Clear search
        </Button>
      </div>
      <ul
        v-else
        :class="
          wide ? 'flex flex-col py-1' : 'flex flex-col divide-y overflow-hidden rounded-lg border'
        "
        data-testid="pokedex-species-list"
      >
        <li v-for="row in rows" :key="row.id">
          <NuxtLink
            :to="pokedexSpeciesPath(row.id)"
            :aria-current="route.path === pokedexSpeciesPath(row.id) ? 'page' : undefined"
            class="hover:bg-muted/50 aria-[current=page]:border-primary aria-[current=page]:bg-muted flex items-center gap-2 border-l-4 border-transparent px-3 py-1 text-sm focus-visible:ring-inset aria-[current=page]:font-medium"
            :class="focus"
          >
            <Sprite :species="row.id" surface="pokedex-row" />
            <span class="mr-auto truncate font-medium">{{ row.name }}</span>
            <span class="flex shrink-0 gap-0.5">
              <TypeIcon
                v-for="type in names.data.value.typesBySpecies[row.id]"
                :key="type"
                :type="type"
              />
            </span>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </div>
</template>
