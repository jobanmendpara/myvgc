<script setup lang="ts">
import type { Named } from '@myvgc/core/schema'
import type { PokedexTabKind } from '@/composables/usePokedexTab'
import type { DetailKind } from '@/lib/details'
import { LIST_STYLE_LOOKS } from '@/lib/list-style-look'

/**
 * One of the Pokédex list's tabs, as its tab panel: its search box and filters, then its rows,
 * each a link to its entry, looking like the Compact List style's rows. On wide screens the
 * search and filters stay put while the rows scroll. The rows come from the names list on the
 * device, so a tab works with no signal.
 */
const props = defineProps<{
  wide: boolean
  /** Which tab, such as `moves`: names its ids and test ids. */
  kind: PokedexTabKind
  /** The search box's placeholder and accessible name, such as "Find a move". */
  searchLabel: string
  rows: Named[]
  /** Each row's entry. */
  to: (id: string) => string
  /** What the rows are, for "No moves match", such as "moves". */
  noun: string
  /** Why no row matches beyond the search, such as " with the picked type"; '' with no filter. */
  filterNote: string
  /** The button that clears the search and filters, such as "Clear search and filters". */
  clearLabel: string
  /** The kind of Short card each row has, if any. */
  details?: DetailKind
}>()
const query = defineModel<string>('query', { required: true })
const emit = defineEmits<{ clear: [] }>()
defineSlots<{
  filters(): unknown
  row(props: { row: Named }): unknown
}>()

const names = useChampionsNames()
const route = useRoute()
const look = LIST_STYLE_LOOKS.compact

const filtering = computed(() => query.value.trim() !== '' || props.filterNote !== '')
</script>

<template>
  <div
    :id="`pokedex-panel-${kind}`"
    role="tabpanel"
    :aria-labelledby="`pokedex-tab-${kind}`"
    :class="wide ? 'flex min-h-0 flex-1 flex-col' : 'flex flex-col gap-4'"
  >
    <div class="flex flex-col gap-3" :class="wide ? 'shrink-0 border-b px-3 pb-3' : ''">
      <Label :for="`pokedex-search-${kind}`" class="sr-only">{{ searchLabel }}</Label>
      <Input
        :id="`pokedex-search-${kind}`"
        v-model="query"
        type="search"
        autocomplete="off"
        :placeholder="searchLabel"
      />
      <slot name="filters" />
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
          No {{ noun }} match<template v-if="query.trim()"> “{{ query.trim() }}”</template
          >{{ filterNote }}.
        </p>
        <Button v-if="filtering" variant="outline" size="sm" @click="emit('clear')">
          {{ filterNote ? clearLabel : 'Clear search' }}
        </Button>
      </div>
      <ul v-else :class="look.list(wide)" :data-testid="`pokedex-${kind}-list`">
        <!-- With no hover the trigger wraps the link and its ⓘ, which fill the row. -->
        <li
          v-for="row in rows"
          :key="row.id"
          :class="details && '[&>span]:flex [&>span>a]:flex-1 [&>span>button]:mr-3'"
        >
          <ShortCardTrigger
            v-if="details"
            :id="row.id"
            :kind="details"
            :label="`${row.name} details`"
            :to="to(row.id)"
            :aria-current="route.path === to(row.id) ? 'page' : undefined"
            :class="look.link(wide)"
          >
            <slot name="row" :row="row" />
          </ShortCardTrigger>
          <NuxtLink
            v-else
            :to="to(row.id)"
            :aria-current="route.path === to(row.id) ? 'page' : undefined"
            :class="look.link(wide)"
          >
            <slot name="row" :row="row" />
          </NuxtLink>
        </li>
      </ul>
    </div>
  </div>
</template>
