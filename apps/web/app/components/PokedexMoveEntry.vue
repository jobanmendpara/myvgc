<script setup lang="ts">
import { moveTargetLabel, pokemonThatLearn } from '@myvgc/core/schema'

/**
 * A move's Pokédex entry: its name, Type icon, category and priority (when it isn't 0), tiles
 * for its power, accuracy and Champions' PP, its short description, target and contact, the long
 * description, and the Pokémon that learn it, closed at first.
 *
 * The names list gives the name, type and power; the rest waits for the Pokédex's details, which
 * load in the background (ADR 17).
 */
const props = defineProps<{
  /** The move's Showdown ID, such as `fakeout`. */
  move: string
}>()

const names = useChampionsNames()
const pokedex = useChampionsPokedex()

const name = computed(() => names.data.value?.moves[props.move])
const type = computed(() => names.data.value?.moveTypes[props.move])
const details = computed(() => pokedex.data.value?.moves[props.move])

// A status move does no damage, and a damaging move with no set power (Low Kick) varies. The
// names list has only damaging moves' power; the details have every move's accuracy.
const power = computed(() => {
  if (details.value?.category === 'Status') return '—'
  const known = names.data.value?.powerAndAccuracy[props.move]
  if (!known) return details.value ? '—' : '…'
  return known.power ?? 'Varies'
})
const accuracy = computed(() => {
  if (!details.value) return '…'
  return details.value.accuracy === null ? '—' : `${details.value.accuracy}%`
})

const learners = computed(() =>
  pokedex.data.value && names.data.value
    ? pokemonThatLearn(pokedex.data.value, names.data.value.species, props.move)
    : [],
)
</script>

<template>
  <PokedexEntryShell
    :name="name"
    noun="move"
    :entry-id="move"
    :has-details="!!details"
    testid="pokedex-move-entry"
  >
    <header class="flex flex-col gap-2">
      <h1 class="text-2xl font-semibold break-words">{{ name }}</h1>
      <div class="flex flex-wrap items-center gap-1.5">
        <TypeIcon :type="type" labelled />
        <MoveCategoryBadge v-if="details" :category="details.category" />
        <span
          v-if="details?.priority"
          class="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-900 dark:bg-violet-950 dark:text-violet-200"
          >Priority {{ details.priority > 0 ? '+' : '' }}{{ details.priority }}</span
        >
      </div>
    </header>

    <dl class="grid grid-cols-3 gap-2 text-center" data-testid="pokedex-move-numbers">
      <div class="bg-muted rounded-lg p-2">
        <dt class="text-muted-foreground text-xs">Power</dt>
        <dd class="text-lg font-semibold tabular-nums">{{ power }}</dd>
      </div>
      <div class="bg-muted rounded-lg p-2">
        <dt class="text-muted-foreground text-xs">Accuracy</dt>
        <dd class="text-lg font-semibold tabular-nums">{{ accuracy }}</dd>
      </div>
      <div class="bg-muted rounded-lg p-2">
        <dt class="text-muted-foreground text-xs">PP</dt>
        <dd class="text-lg font-semibold tabular-nums">{{ details?.pp ?? '…' }}</dd>
      </div>
    </dl>

    <template v-if="details" #details>
      <PokedexInDetail :entry="details">
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt class="text-muted-foreground">Target</dt>
          <dd>{{ moveTargetLabel(details.target) }}</dd>
          <dt class="text-muted-foreground">Contact</dt>
          <dd>{{ details.contact ? 'Makes contact' : 'No contact' }}</dd>
        </dl>
      </PokedexInDetail>

      <PokedexDisclosure
        title="Pokémon that learn it"
        :count="learners.length"
        :entry="move"
        data-testid="pokedex-learners"
      >
        <PokedexSpeciesLinks :species="learners" />
      </PokedexDisclosure>
    </template>
  </PokedexEntryShell>
</template>
