<script setup lang="ts">
// A species' or form's Pokédex entry, such as /pokedex/species/incineroar.
import { pokedexPath } from '@/lib/paths'
const route = useRoute()
const species = computed(() => String(route.params.id))
const names = useChampionsNames()
useHead({
  title: computed(() => {
    const name = names.data.value?.species[species.value]
    return name ? `${name} · Pokédex · MyVGC` : 'Pokédex · MyVGC'
  }),
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <ListBackLink :to="pokedexPath">Pokédex</ListBackLink>
    <PokedexSpeciesEntry :species="species" />
  </div>
</template>
