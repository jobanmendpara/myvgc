<script setup lang="ts">
import { searchPokedexSpecies, togglePickedType, type TypeId, TYPES } from '@myvgc/core/schema'
import { focus, LIST_STYLE_LOOKS } from '@/lib/list-style-look'
import { pokedexSpeciesPath, pokedexTypesPath } from '@/lib/paths'

// The Pokédex's list, as ListDetail's `#list`, laid out like ListColumn: a header with the title,
// the tabs and the tab's search, then its rows, which look like the Compact List style's. It has
// no List style of its own, so it isn't a ListColumn. On wide screens it is a 24 rem column whose header
// stays put while the rows scroll. Moves, Items and Abilities join the Pokémon tab later (DEV-299).
// Types is a tab that opens the Types page beside the column, or as its own page on a phone, while
// the column keeps the Pokémon tab's rows; the Pokémon tab then leads back to the Pokédex. It reads
// the names list on the device, so it works with no signal.
defineProps<{ wide: boolean }>()

const names = useChampionsNames()
const route = useRoute()

// Both last for the session, like a list's search (useListSearch), so they survive opening an
// entry and going Back on a phone.
const query = useState('pokedex-species-query', () => '')
const types = useState<TypeId[]>('pokedex-species-types', () => [])

const rows = computed(() =>
  names.data.value ? searchPokedexSpecies(names.data.value, query.value, types.value) : [],
)
const filtering = computed(() => query.value.trim() !== '' || types.value.length > 0)
function clearFilters() {
  query.value = ''
  types.value = []
}

const onTypes = computed(() => route.path.replace(/\/$/, '') === pokedexTypesPath)
const tabClass = (current: boolean) =>
  current ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground hover:text-foreground'

const look = LIST_STYLE_LOOKS.compact
</script>

<template>
  <div :class="wide ? 'flex min-h-0 w-96 flex-1 flex-col' : 'flex flex-col gap-4'">
    <div class="flex flex-col gap-3" :class="wide ? 'shrink-0 border-b p-3' : ''">
      <h1 :class="wide ? 'text-lg font-semibold' : 'text-2xl font-semibold'">Pokédex</h1>
      <!-- Types opens a page rather than a panel, so it is a link beside the tablist, in the same bar. -->
      <div class="bg-muted flex gap-0.5 rounded-lg p-0.5 text-sm">
        <div role="tablist" aria-label="Pokédex" class="flex flex-1 gap-0.5">
          <button
            id="pokedex-tab-species"
            type="button"
            role="tab"
            :aria-selected="!onTypes"
            aria-controls="pokedex-panel-species"
            class="flex-1 rounded-md px-2 py-1"
            :class="[focus, tabClass(!onTypes)]"
            @click="onTypes && navigateTo('/pokedex')"
          >
            Pokémon
          </button>
        </div>
        <NuxtLink
          :to="pokedexTypesPath"
          class="flex-1 rounded-md px-2 py-1 text-center"
          :class="[focus, tabClass(onTypes)]"
          :aria-current="onTypes ? 'page' : undefined"
        >
          Types
        </NuxtLink>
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
            @click="types = togglePickedType(types, type.id)"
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
        <p class="text-muted-foreground">
          No Pokémon match<template v-if="query.trim()"> “{{ query.trim() }}”</template
          ><template v-if="types.length"> with the picked types</template>.
        </p>
        <Button v-if="filtering" variant="outline" size="sm" @click="clearFilters">
          {{ types.length ? 'Clear search and types' : 'Clear search' }}
        </Button>
      </div>
      <ul v-else :class="look.list(wide)" data-testid="pokedex-species-list">
        <li v-for="row in rows" :key="row.id">
          <NuxtLink
            :to="pokedexSpeciesPath(row.id)"
            :aria-current="route.path === pokedexSpeciesPath(row.id) ? 'page' : undefined"
            :class="look.link(wide)"
          >
            <span class="flex min-w-0 items-center gap-2">
              <Sprite :species="row.id" surface="pokedex-row" />
              <span class="truncate font-medium">{{ row.name }}</span>
            </span>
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
