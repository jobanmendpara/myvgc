<script setup lang="ts">
// An item's Pokédex entry, such as /pokedex/items/sitrusberry.
import { pokedexPath } from '@/lib/paths'
const route = useRoute()
const item = computed(() => String(route.params.id))
const names = useChampionsNames()
useHead({
  title: computed(() => {
    const name = names.data.value?.items[item.value]
    return name ? `${name} · Pokédex · MyVGC` : 'Pokédex · MyVGC'
  }),
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <ListBackLink :to="pokedexPath">Pokédex</ListBackLink>
    <PokedexItemEntry :item="item" />
  </div>
</template>
