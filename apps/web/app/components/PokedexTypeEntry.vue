<script setup lang="ts">
import { searchPokedexMoves, searchPokedexSpecies, type TypeId, typeName } from '@myvgc/core/schema'
import { pokedexMovePath } from '@/lib/paths'

/**
 * A type's Pokédex entry: its Type matchups and what it hits, which come from core and need no
 * signal, then its Pokémon and its moves, each closed at first. Those come from the names list;
 * a move's category waits for the Pokédex's details (ADR 17).
 */
const props = defineProps<{
  /** The type's ID, such as `fire`. */
  type: string
}>()

const names = useChampionsNames()
const pokedex = useChampionsPokedex()

const name = computed(() => typeName(props.type))
const known = computed(() => (name.value ? (props.type as TypeId) : undefined))

const species = computed(() =>
  known.value && names.data.value ? searchPokedexSpecies(names.data.value, '', [known.value]) : [],
)
const moves = computed(() =>
  known.value && names.data.value
    ? searchPokedexMoves(names.data.value, undefined, '', { type: known.value }).map((move) => ({
        ...move,
        category: pokedex.data.value?.moves[move.id]?.category,
      }))
    : [],
)
</script>

<template>
  <p v-if="!known" class="text-muted-foreground" data-testid="pokedex-not-found">
    The Pokédex has no type called “{{ type }}”.
  </p>
  <article
    v-else
    class="flex max-w-2xl flex-col gap-6"
    :aria-label="name"
    data-testid="pokedex-type-entry"
  >
    <header class="flex items-center gap-3">
      <TypeIcon :type="known" :size="48" />
      <div class="flex flex-col">
        <span class="text-muted-foreground text-xs">Type</span>
        <h1 class="text-2xl font-semibold">{{ name }}</h1>
      </div>
    </header>

    <TypesResults :types="[known]" labelled heading="h2" />

    <p v-if="!names.data.value && names.isPending.value" class="text-muted-foreground text-sm">
      Loading…
    </p>
    <Alert v-else-if="!names.data.value" variant="destructive" role="alert">
      <AlertDescription
        >Couldn't load the Pokédex. Check your connection and try again.</AlertDescription
      >
    </Alert>
    <template v-else>
      <PokedexDisclosure
        :title="`${name} Pokémon`"
        :count="species.length"
        :entry="type"
        data-testid="pokedex-type-species"
      >
        <PokedexSpeciesLinks :species="species" />
      </PokedexDisclosure>

      <PokedexDisclosure
        :title="`${name} moves`"
        :count="moves.length"
        :entry="type"
        data-testid="pokedex-type-moves"
      >
        <ul class="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-3 gap-y-0.5 text-sm">
          <li v-for="move in moves" :key="move.id">
            <NuxtLink
              :to="pokedexMovePath(move.id)"
              class="focus-visible:ring-ring/50 flex items-center gap-1.5 rounded-sm py-0.5 outline-none hover:underline focus-visible:ring-3"
            >
              <span class="truncate" :title="move.name">{{ move.name }}</span>
              <MoveCategoryBadge v-if="move.category" :category="move.category" />
            </NuxtLink>
          </li>
        </ul>
      </PokedexDisclosure>
    </template>
  </article>
</template>
