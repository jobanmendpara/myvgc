<script setup lang="ts">
// A move's Pokédex entry, such as /pokedex/moves/fakeout.
import { pokedexPath } from '@/lib/paths'
const route = useRoute()
const move = computed(() => String(route.params.id))
const names = useChampionsNames()
useHead({
  title: computed(() => {
    const name = names.data.value?.moves[move.value]
    return name ? `${name} · Pokédex · MyVGC` : 'Pokédex · MyVGC'
  }),
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <ListBackLink :to="pokedexPath">Pokédex</ListBackLink>
    <PokedexMoveEntry :move="move" />
  </div>
</template>
