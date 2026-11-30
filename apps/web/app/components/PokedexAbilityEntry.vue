<script setup lang="ts">
import { pokemonWithAbility } from '@myvgc/core/schema'

/**
 * An ability's Pokédex entry: its name, the short and long descriptions, and the Pokémon with
 * it, in an ordinary slot or hidden. All but the name wait for the Pokédex's details, which load
 * in the background (ADR 17).
 */
const props = defineProps<{
  /** The ability's Showdown ID, such as `intimidate`. */
  ability: string
}>()

const names = useChampionsNames()
const pokedex = useChampionsPokedex()

const name = computed(() => names.data.value?.abilities[props.ability])
const details = computed(() => pokedex.data.value?.abilities[props.ability])
const holders = computed(() =>
  pokedex.data.value && names.data.value
    ? pokemonWithAbility(pokedex.data.value, names.data.value.species, props.ability)
    : [],
)
</script>

<template>
  <PokedexEntryShell
    :name="name"
    noun="ability"
    :entry-id="ability"
    :has-details="!!details"
    testid="pokedex-ability-entry"
  >
    <header class="flex flex-col">
      <span class="text-muted-foreground text-xs">Ability</span>
      <h1 class="text-2xl font-semibold break-words">{{ name }}</h1>
    </header>

    <template v-if="details" #details>
      <PokedexInDetail :entry="details" />

      <section v-if="holders.length" class="flex flex-col gap-2" data-testid="pokedex-holders">
        <h2 class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Pokémon with this ability
          <span class="font-normal tabular-nums">({{ holders.length }})</span>
        </h2>
        <PokedexSpeciesLinks :species="holders" />
      </section>
    </template>
  </PokedexEntryShell>
</template>
