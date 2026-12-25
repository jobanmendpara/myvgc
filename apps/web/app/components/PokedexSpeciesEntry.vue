<script setup lang="ts">
import {
  movesItCanLearn,
  STAT_IDS,
  STAT_NAMES,
  type TypeId,
  weightPower,
  speciesNameOf,
} from '@myvgc/core/schema'
import { MOVE_TYPE_ICON_SIZE } from '@/lib/icons'
import {
  pokedexAbilityPath,
  pokedexItemPath,
  pokedexMovePath,
  pokedexSpeciesPath,
} from '@/lib/paths'

/**
 * A species' or form's Pokédex entry: its Sprite, name and Type icons, links to the family's other
 * forms and Megas, the Mega Stone a Mega needs, its abilities, base stats, Type matchups, weight
 * and the moves it can learn, closed at first. Its abilities and Mega Stone link to their
 * entries. `compact` is the same entry at 20 rem wide, without the form links, the learnset or
 * the links to other entries, for the build editor's columns (DEV-302), where following a link
 * would leave the build being edited.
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

const learnset = computed(() =>
  !props.compact && pokedex.data.value && names.data.value
    ? movesItCanLearn(pokedex.data.value, names.data.value.moves, props.species)
    : [],
)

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
const linkClass =
  'focus-visible:ring-ring/50 rounded-sm outline-none hover:underline focus-visible:ring-3'
// A name in running text that links to its entry, underlined so it reads as a link.
const textLinkClass =
  'focus-visible:ring-ring/50 decoration-muted-foreground/50 hover:decoration-foreground rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3'
</script>

<template>
  <p v-if="!names.data.value && names.isPending.value" class="text-muted-foreground">Loading…</p>
  <Alert v-else-if="!names.data.value" variant="destructive" role="alert">
    <AlertDescription
      >Couldn't load the Pokédex. Check your connection and try again.</AlertDescription
    >
  </Alert>
  <p v-else-if="!name" class="text-muted-foreground" data-testid="pokedex-not-found">
    The Pokédex has no Pokémon called “{{ speciesNameOf(names.data.value, species) }}”.
  </p>
  <article
    v-else
    class="flex flex-col"
    :class="compact ? 'w-full max-w-80 gap-4 text-sm' : 'max-w-2xl gap-6'"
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
          <TypeLink v-for="type in types" :key="type" :type="type" labelled />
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
      <span v-if="compact" class="flex items-center gap-1 font-medium" data-testid="mega-stone">
        <ItemIcon :item="details.megaStone" />
        {{ names.data.value.items[details.megaStone] ?? details.megaStone }}
      </span>
      <ShortCardTrigger
        v-else
        :id="details.megaStone"
        kind="items"
        :label="`${names.data.value.items[details.megaStone] ?? details.megaStone} details`"
        :to="pokedexItemPath(details.megaStone)"
        :trigger-class="`flex items-center gap-1 font-medium ${textLinkClass}`"
        data-testid="mega-stone"
      >
        <ItemIcon :item="details.megaStone" />
        {{ names.data.value.items[details.megaStone] ?? details.megaStone }}
      </ShortCardTrigger>
    </p>

    <section class="flex flex-col gap-2">
      <component :is="sectionHeading" :class="sectionClass">Abilities</component>
      <ul class="flex flex-col gap-1.5" data-testid="pokedex-abilities">
        <li v-for="ability in abilities" :key="ability.id" class="flex flex-col">
          <span class="flex items-baseline gap-2">
            <span v-if="compact" class="font-medium">{{ ability.name }}</span>
            <NuxtLink
              v-else
              :to="pokedexAbilityPath(ability.id)"
              class="font-medium"
              :class="textLinkClass"
              >{{ ability.name }}</NuxtLink
            >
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

    <section v-if="types.length" class="flex flex-col gap-2">
      <component :is="sectionHeading" :class="sectionClass">
        Type matchups <span class="font-normal normal-case">(damage taken)</span>
      </component>
      <TypeMatchupsList
        :types="types"
        :labelled="!compact"
        linked
        data-testid="pokedex-type-matchups"
      />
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

    <PokedexDisclosure
      v-if="details && !compact"
      title="Moves it can learn"
      :count="learnset.length"
      :entry="species"
      data-testid="pokedex-learnset"
    >
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-3 gap-y-0.5 text-sm">
        <li v-for="move in learnset" :key="move.id">
          <ShortCardTrigger
            :id="move.id"
            kind="moves"
            :label="`${move.name} details`"
            :to="pokedexMovePath(move.id)"
            :trigger-class="`flex min-w-0 items-center gap-1.5 py-0.5 ${linkClass}`"
          >
            <TypeIcon :type="names.data.value.moveTypes[move.id]" :size="MOVE_TYPE_ICON_SIZE" />
            <span class="truncate">{{ move.name }}</span>
          </ShortCardTrigger>
        </li>
      </ul>
    </PokedexDisclosure>

    <p v-if="!details && pokedex.isPending.value" class="text-muted-foreground text-sm">
      Loading the rest of the entry…
    </p>
    <p v-else-if="!details && pokedex.isError.value" class="text-muted-foreground text-sm">
      The rest of the entry loads once this device has had a signal.
    </p>
  </article>
</template>
