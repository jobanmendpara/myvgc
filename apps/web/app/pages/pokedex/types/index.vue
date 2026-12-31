<script setup lang="ts">
import { typeName } from '@myvgc/core/schema'
import { pickedTypeFromQuery, pokedexPath } from '@/lib/paths'
import { readSessionStored, writeSessionStored } from '@/lib/storage'

// The Pokédex's Types page, in the User's Types layout (DEV-301, DEV-305), chosen from Display
// options: Chart (a picker for up to two types, their Type matchups and what each one hits, above
// the whole type chart), List (the same with type names, then a row per type opening its entry)
// or Calculator (the picker in a panel, the chart only on request). The rules come from core, so
// it works with no signal.
useHead({ title: 'Types · Pokédex · MyVGC' })

const { layout } = useTypesLayout()

// The picks last for the browser tab's session, a reload included, like the Pokémon tab's type
// filter, and carry over between layouts.
const places = usePickedTypePlaces()
const picked = computed(() => places.value.filter((type) => type !== null))

// A Type icon elsewhere in the Pokédex opens this page as /pokedex/types?type=fire: pick that type
// here and for the Pokémon tab's filter, show that tab, then drop the query so the same icon
// works again and a reload keeps the picks, not the address.
const route = useRoute()
const speciesFilter = usePickedTypes(PICKED_TYPES_KEYS.speciesFilter)
const tab = usePokedexTab()
watch(
  () => route.query.type,
  (asked) => {
    if (asked === undefined) return
    const type = pickedTypeFromQuery(asked)
    if (type) {
      places.value = [type, null]
      speciesFilter.value = [type]
      tab.value = 'species'
    }
    void navigateTo({ path: route.path, query: {} }, { replace: true })
  },
  { immediate: true },
)

const pickedName = computed(() => picked.value.map(typeName).join(' / '))

// Calculator shows the chart only when asked, and keeps it open for the browser tab's session
// (DEV-417), as the picks are, so a reload or coming back still shows it.
const CHART_SHOWN_KEY = 'pokedex-types-chart-shown'
const chartShown = useState<boolean>(
  CHART_SHOWN_KEY,
  () => readSessionStored(CHART_SHOWN_KEY) === 'true',
)
watch(chartShown, (shown) => writeSessionStored(CHART_SHOWN_KEY, String(shown)))
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6" :data-types-layout="layout">
    <ListBackLink :to="pokedexPath">Pokédex</ListBackLink>
    <h1 class="page-title">Types</h1>

    <template v-if="layout === 'calculator'">
      <div class="bg-muted/40 flex flex-col gap-4 rounded-xl border p-4">
        <TypesPicker v-model="places" labelled />
        <section
          v-if="picked.length"
          aria-labelledby="types-picked-heading"
          class="flex flex-col gap-4"
          data-testid="types-results"
        >
          <h2 id="types-picked-heading" class="flex items-center gap-2 text-lg font-semibold">
            <span class="flex gap-1" aria-hidden="true">
              <TypeIcon v-for="type in picked" :key="type" :type="type" :size="32" />
            </span>
            {{ pickedName }}
          </h2>
          <TypesResults :types="picked" labelled />
        </section>
        <p v-else class="text-muted-foreground text-sm">
          Pick a type to see what it's weak to, what it resists, and what it hits.
        </p>
      </div>
      <Button
        variant="outline"
        class="self-start"
        :aria-expanded="chartShown"
        @click="chartShown = !chartShown"
      >
        {{ chartShown ? 'Hide the type chart' : 'Show the whole type chart' }}
      </Button>
      <TypeChart v-if="chartShown" :picked="places" />
    </template>

    <template v-else>
      <TypesPicker v-model="places" :labelled="layout === 'list'" />
      <section
        v-if="picked.length"
        aria-labelledby="types-picked-heading"
        class="flex flex-col gap-5 rounded-lg border p-4"
        data-testid="types-results"
      >
        <h2 id="types-picked-heading" class="flex items-center gap-2 font-semibold">
          <span class="flex gap-0.5" aria-hidden="true">
            <TypeIcon v-for="type in picked" :key="type" :type="type" />
          </span>
          {{ pickedName }}
        </h2>
        <TypesResults :types="picked" :labelled="layout === 'list'" />
      </section>
      <TypesList v-if="layout === 'list'" />
      <TypeChart v-else :picked="places" />
    </template>
  </div>
</template>
