<script setup lang="ts">
// An ability's Pokédex entry, such as /pokedex/abilities/intimidate.
import { pokedexPath } from '@/lib/paths'
const route = useRoute()
const ability = computed(() => String(route.params.id))
const names = useChampionsNames()
useHead({
  title: computed(() => {
    const name = names.data.value?.abilities[ability.value]
    return name ? `${name} · Pokédex · MyVGC` : 'Pokédex · MyVGC'
  }),
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <ListBackLink :to="pokedexPath">Pokédex</ListBackLink>
    <PokedexAbilityEntry :ability="ability" />
  </div>
</template>
