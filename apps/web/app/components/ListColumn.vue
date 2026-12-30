<script setup lang="ts">
import { XIcon } from '@lucide/vue'
import {
  DEFAULT_LIST_STYLES,
  type ListStyle,
  type ListStyles,
  speciesNameOf,
} from '@myvgc/core/schema'
import { LIST_STYLE_LOOKS } from '@/lib/list-style-look'

// The list of Tournaments, Teams or Opponents, as ListDetail's `#list`: a header with the title,
// then a row with the List style control and the page's actions, the search box and its Search by Pokémon (a
// Pokémon button opening a species picker, each pick a removable chip), then the rows in the list's
// List style, or the loading, error, empty or no-matches state. On wide screens it is the list
// column: its width follows the List style, and the header stays put while the rows scroll.
const props = defineProps<{
  /** Which list, for its List style. */
  list: keyof ListStyles
  title: string
  /** What the list holds, such as `Tournaments`, for the search box and its empty state. */
  noun: string
  searchPlaceholder: string
  wide: boolean
  /** Whether the list itself is still loading. */
  pending: boolean
  /** Whether that load is paused, waiting for a signal. */
  paused: boolean
  /** Whether the list couldn't be loaded. */
  loadFailed: boolean
  /** Whether the list loaded with nothing in it: the `#empty` slot shows instead. */
  empty: boolean
  /** Whether a search found nothing in a list that isn't empty. */
  noMatches: boolean
}>()
/** The search box's query. */
const query = defineModel<string>('query', { required: true })
/** The species picked to Search by Pokémon, by Showdown ID. */
const pokemon = defineModel<string[]>('pokemon', { required: true })
defineSlots<{
  /** Below the title, beside the List style control, such as the New button. */
  actions(): unknown
  /** Below the title and above the search box, such as a form to add an item. */
  header?(): unknown
  empty(): unknown
  default(props: { listStyle: ListStyle }): unknown
}>()

const { style, changeable, failed, setStyle } = useListStyle(props.list)
// On a device with nothing cached yet, wait for the List style too, so the wrong one never
// flashes up first.
const waiting = computed(() => props.pending || !style.value)
// With no signal and nothing saved, nothing is coming: say so rather than a skeleton that never
// ends, as the Dashboard does.
const waitingOffline = computed(() => props.pending && props.paused)
const loading = computed(() => waiting.value && !waitingOffline.value)
const showControl = computed(() => !waiting.value && !props.loadFailed && !props.empty)
const width = computed(
  () => LIST_STYLE_LOOKS[style.value ?? DEFAULT_LIST_STYLES[props.list]].columnWidth,
)

const names = useChampionsNames()
const nameOf = (species: string) => speciesNameOf(names.data.value, species)
const pickerId = computed(() => `pick-pokemon-${props.list}`)
const picking = ref(false)
// The species picker's choice: each one is added to the picks, and the picker clears for the
// next, keeping the focus.
const choice = ref<string | null>(null)
watch(choice, async (species) => {
  if (!species) return
  if (!pokemon.value.includes(species)) pokemon.value = [...pokemon.value, species]
  choice.value = null
  await nextTick()
  document.getElementById(pickerId.value)?.focus()
})
const unpick = (species: string) => (pokemon.value = pokemon.value.filter((s) => s !== species))

const typed = computed(() => query.value.trim())
/** What a search that found nothing looked for, such as `have Rotom or Incineroar`. */
const noMatchesText = computed(() => {
  const parts = []
  if (pokemon.value.length) {
    const picked = new Intl.ListFormat('en', { type: 'disjunction' }).format(
      pokemon.value.map(nameOf),
    )
    parts.push(`have ${picked}`)
  }
  if (typed.value) parts.push(`match “${typed.value}”`)
  return `No ${props.noun} ${parts.join(' and ')}.`
})
function clearSearch() {
  query.value = ''
  pokemon.value = []
}
</script>

<template>
  <div :class="wide ? ['flex min-h-0 flex-1 flex-col', width] : 'flex flex-col gap-6'">
    <div class="flex flex-col" :class="wide ? 'shrink-0 gap-3 border-b p-3' : 'gap-6'">
      <div class="flex flex-col gap-1">
        <h1 :class="wide ? 'text-lg font-semibold' : 'page-title mb-3'">
          {{ title }}
        </h1>
        <!-- A row of their own, so neither the title's length nor the column's width, which the
             List style sets, ever moves the action to another line. -->
        <div class="flex flex-wrap items-center justify-between gap-3 empty:hidden">
          <ListStyleControl
            v-if="showControl"
            shape="unslanted"
            :model-value="style"
            :name="`list-style-${list}`"
            :disabled="!changeable"
            @update:model-value="setStyle"
          />
          <slot name="actions" />
        </div>
        <p v-if="showControl && failed" class="text-destructive text-xs" role="alert">
          Couldn't save the List style. Try again.
        </p>
      </div>
      <slot name="header" />
      <template v-if="showControl">
        <Label :for="`search-${list}`" class="sr-only">Search {{ noun }}</Label>
        <div class="flex flex-col gap-2">
          <div class="flex gap-2">
            <Input
              :id="`search-${list}`"
              v-model="query"
              type="search"
              autocomplete="off"
              class="flex-1"
              :placeholder="searchPlaceholder"
            />
            <Button
              type="button"
              variant="ghost"
              shape="unslanted-flat"
              :aria-expanded="picking"
              :aria-controls="`${pickerId}-panel`"
              @click="picking = !picking"
              >Pokémon</Button
            >
          </div>
          <div v-if="picking" :id="`${pickerId}-panel`">
            <NamePicker
              :id="pickerId"
              v-model="choice"
              label="Search by Pokémon"
              kind="species"
              placeholder="Search for a species"
            />
          </div>
          <ul
            v-if="pokemon.length"
            class="flex flex-wrap gap-2"
            aria-label="Picked Pokémon"
            data-testid="pokemon-picks"
          >
            <li
              v-for="species in pokemon"
              :key="species"
              class="slant flex items-center gap-1 py-0.5 pr-1 pl-2 text-sm"
            >
              <Sprite :species="species" surface="pokemon-pick" />
              <span>{{ nameOf(species) }}</span>
              <Button
                type="button"
                variant="ghost"
                shape="unslanted-flat"
                size="icon"
                class="size-6"
                :aria-label="`Remove ${nameOf(species)}`"
                @click="unpick(species)"
              >
                <XIcon class="size-3.5" aria-hidden="true" />
              </Button>
            </li>
          </ul>
        </div>
      </template>
    </div>

    <div :class="{ 'min-h-0 flex-1 overflow-y-auto pb-16': wide }">
      <div
        v-if="loading"
        class="flex flex-col gap-2"
        :class="{ 'p-2': wide }"
        data-testid="list-skeleton"
      >
        <p role="status" class="sr-only">Loading your {{ noun }}</p>
        <div
          v-for="n in 5"
          :key="n"
          class="flex flex-col gap-2 rounded-lg border p-3"
          aria-hidden="true"
        >
          <Skeleton class="my-0.5 h-4 w-2/3" />
          <Skeleton class="my-0.5 h-3 w-1/3" />
        </div>
      </div>
      <div v-else-if="waitingOffline" :class="{ 'p-2': wide }">
        <OfflineNothingSaved
          :description="`Your ${noun} will show when you're back online.`"
          data-testid="list-offline"
        />
      </div>
      <div v-else-if="loadFailed" :class="{ 'p-2': wide }">
        <Alert variant="destructive" role="alert">
          <AlertDescription
            >Couldn't load your {{ noun }}. Check your connection and try again.</AlertDescription
          >
        </Alert>
      </div>
      <div v-else-if="empty" :class="{ 'p-2': wide }">
        <slot name="empty" />
      </div>
      <div
        v-else-if="noMatches"
        class="flex flex-col items-start gap-3"
        :class="wide ? 'p-3 text-sm' : ''"
        data-testid="list-no-matches"
      >
        <p class="text-muted-foreground">{{ noMatchesText }}</p>
        <Button variant="outline" size="sm" @click="clearSearch">Clear search</Button>
      </div>
      <slot v-else :list-style="style!" />
    </div>
  </div>
</template>
