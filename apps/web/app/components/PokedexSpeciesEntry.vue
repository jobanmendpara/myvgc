<script setup lang="ts">
import {
  MATCHUP_MULTIPLIERS,
  type MatchupMultiplier,
  STAT_IDS,
  STAT_NAMES,
  type TypeId,
  typeMatchups,
  weightPower,
} from '@myvgc/core/schema'
import { pokedexSpeciesPath } from '@/lib/paths'

/**
 * A species' or form's Pokédex entry: its Sprite, name and Type icons, links to the family's other
 * forms and Megas, the Mega Stone a Mega needs, its abilities, base stats, Type matchups and
 * weight. `compact` is the same entry at 20 rem wide, without the form links, for the build
 * editor's columns (DEV-302).
 *
 * Everything comes from the device: the names list first, then the Pokédex's details, which load
 * in the background (ADR 17). Until those arrive, the parts they hold wait and the rest shows.
 */
const props = defineProps<{
  /** The species' or form's Showdown ID, such as `charizardmegax`. */
  species: string
  compact?: boolean
}>()

const names = useChampionsNames()
const pokedex = useChampionsPokedex()

const name = computed(() => names.data.value?.species[props.species])
const details = computed(() => pokedex.data.value?.species[props.species])
const types = computed<TypeId[]>(() => names.data.value?.typesBySpecies[props.species] ?? [])
const stats = computed(() => names.data.value?.baseStats[props.species])
const baseStatTotal = computed(() =>
  stats.value ? STAT_IDS.reduce((sum, stat) => sum + stats.value![stat], 0) : 0,
)

// Written as the glossary writes Type matchups.
const MULTIPLIER_LABELS: Record<Exclude<MatchupMultiplier, 1>, string> = {
  4: '4×',
  2: '2×',
  0.5: '½×',
  0.25: '¼×',
  0: '0×',
}
const matchups = computed(() => {
  const [first, second] = types.value
  if (!first) return []
  const found = typeMatchups(second ? [first, second] : [first])
  return MATCHUP_MULTIPLIERS.filter(
    (multiplier): multiplier is Exclude<MatchupMultiplier, 1> => multiplier !== 1,
  )
    .map((multiplier) => ({ multiplier, types: found[multiplier] }))
    .filter((group) => group.types.length > 0)
})

/**
 * Its abilities, hidden one last and marked, each with its short description. Until the Pokédex's
 * details arrive, the names list's abilities show without either.
 */
const abilities = computed(() => {
  const entry = details.value
  const shown = entry
    ? [
        ...entry.abilities.map((id) => ({ id, hidden: false })),
        ...(entry.hiddenAbility ? [{ id: entry.hiddenAbility, hidden: true }] : []),
      ]
    : (names.data.value?.abilitiesBySpecies[props.species] ?? []).map((id) => ({
        id,
        hidden: false,
      }))
  return shown.map(({ id, hidden }) => ({
    id,
    hidden,
    name: names.data.value?.abilities[id] ?? id,
    shortDesc: pokedex.data.value?.abilities[id]?.shortDesc,
  }))
})

const forms = computed(() =>
  !props.compact && details.value && details.value.forms.length > 1 ? details.value.forms : [],
)

// The bars are drawn out of 200, which few base stats pass, and capped there.
const statWidth = (value: number) => `${Math.min(100, (value / 200) * 100)}%`
const statColor = (value: number) =>
  value < 60
    ? 'bg-red-400'
    : value < 90
      ? 'bg-amber-400'
      : value < 120
        ? 'bg-lime-500'
        : 'bg-emerald-500'

const heading = computed(() => (props.compact ? 'h2' : 'h1'))
const sectionHeading = computed(() => (props.compact ? 'h3' : 'h2'))
const sectionClass = 'text-muted-foreground text-xs font-semibold tracking-wide uppercase'
</script>

<template>
  <p v-if="!names.data.value && names.isPending.value" class="text-muted-foreground">Loading…</p>
  <Alert v-else-if="!names.data.value" variant="destructive" role="alert">
    <AlertDescription
      >Couldn't load the Pokédex. Check your connection and try again.</AlertDescription
    >
  </Alert>
  <p v-else-if="!name" class="text-muted-foreground" data-testid="pokedex-not-found">
    The Pokédex has no Pokémon called “{{ species }}”.
  </p>
  <article
    v-else
    class="flex flex-col"
    :class="compact ? 'w-80 gap-4 text-sm' : 'max-w-2xl gap-6'"
    :aria-label="name"
    data-testid="pokedex-species-entry"
  >
    <header class="flex items-center gap-3">
      <Sprite :species="species" surface="pokedex-entry" />
      <div class="flex min-w-0 flex-col gap-1.5">
        <component
          :is="heading"
          class="break-words"
          :class="compact ? 'text-lg font-semibold' : 'text-2xl font-semibold'"
        >
          {{ name }}
        </component>
        <div class="flex flex-wrap gap-1">
          <TypeIcon v-for="type in types" :key="type" :type="type" labelled />
        </div>
      </div>
    </header>

    <nav v-if="forms.length" aria-label="Forms" class="flex flex-wrap gap-1.5">
      <NuxtLink
        v-for="form in forms"
        :key="form"
        :to="pokedexSpeciesPath(form)"
        :aria-current="form === species ? 'page' : undefined"
        class="hover:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-primary/10 focus-visible:ring-ring/50 flex items-center gap-1 rounded-full border py-0.5 pr-2.5 pl-1 text-xs outline-none focus-visible:ring-3 aria-[current=page]:font-medium"
      >
        <Sprite :species="form" surface="pokedex-form" />
        {{ names.data.value.species[form] ?? form }}
      </NuxtLink>
    </nav>

    <p v-if="details?.megaStone" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span class="text-muted-foreground">Mega Evolves with</span>
      <span class="flex items-center gap-1 font-medium" data-testid="mega-stone">
        <ItemIcon :item="details.megaStone" />
        {{ names.data.value.items[details.megaStone] ?? details.megaStone }}
      </span>
    </p>

    <section class="flex flex-col gap-2">
      <component :is="sectionHeading" :class="sectionClass">Abilities</component>
      <ul class="flex flex-col gap-1.5" data-testid="pokedex-abilities">
        <li v-for="ability in abilities" :key="ability.id" class="flex flex-col">
          <span class="flex items-baseline gap-2">
            <span class="font-medium">{{ ability.name }}</span>
            <span v-if="ability.hidden" class="text-muted-foreground text-xs">Hidden</span>
          </span>
          <span v-if="ability.shortDesc" class="text-muted-foreground text-sm">
            {{ ability.shortDesc }}
          </span>
        </li>
      </ul>
    </section>

    <section v-if="stats" class="flex flex-col gap-2">
      <component :is="sectionHeading" :class="sectionClass">Base stats</component>
      <dl
        class="grid grid-cols-[auto_2.5rem_1fr] items-center gap-x-3 gap-y-1 text-sm"
        data-testid="pokedex-base-stats"
      >
        <template v-for="stat in STAT_IDS" :key="stat">
          <dt class="text-muted-foreground">{{ STAT_NAMES[stat] }}</dt>
          <dd class="text-right font-medium tabular-nums">{{ stats[stat] }}</dd>
          <dd aria-hidden="true" class="bg-muted h-2 overflow-hidden rounded-full">
            <div
              class="h-full rounded-full"
              :class="statColor(stats[stat])"
              :style="{ width: statWidth(stats[stat]) }"
            />
          </dd>
        </template>
        <dt class="text-muted-foreground">Total</dt>
        <dd class="text-right font-semibold tabular-nums">{{ baseStatTotal }}</dd>
      </dl>
    </section>

    <section v-if="matchups.length" class="flex flex-col gap-2">
      <component :is="sectionHeading" :class="sectionClass">
        Type matchups <span class="font-normal normal-case">(damage taken)</span>
      </component>
      <dl class="flex flex-col gap-1.5" data-testid="pokedex-type-matchups">
        <div v-for="group in matchups" :key="group.multiplier" class="flex items-start gap-3">
          <dt
            class="w-8 shrink-0 pt-0.5 text-sm font-semibold tabular-nums"
            :class="
              group.multiplier > 1
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-600 dark:text-emerald-400'
            "
          >
            {{ MULTIPLIER_LABELS[group.multiplier] }}
          </dt>
          <dd class="flex flex-wrap gap-1">
            <TypeIcon v-for="type in group.types" :key="type" :type="type" :labelled="!compact" />
          </dd>
        </div>
      </dl>
    </section>

    <section v-if="details" class="flex flex-col gap-1">
      <component :is="sectionHeading" :class="sectionClass">Weight</component>
      <p class="text-sm">
        {{ details.weightkg }} kg
        <span class="text-muted-foreground"
          >· Low Kick and Grass Knot: {{ weightPower(details.weightkg) }} power</span
        >
      </p>
    </section>

    <p v-if="!details && pokedex.isPending.value" class="text-muted-foreground text-sm">
      Loading the rest of the entry…
    </p>
    <p v-else-if="!details && pokedex.isError.value" class="text-muted-foreground text-sm">
      The rest of the entry loads once this device has had a signal.
    </p>
  </article>
</template>
