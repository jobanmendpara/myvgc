<script setup lang="ts">
import { typeName } from '@myvgc/core/schema'
import { pokedexTypesPath } from '@/lib/paths'

// A type's Pokédex entry, such as /pokedex/types/fire, opened from the Types page's List layout.
const route = useRoute()
const type = computed(() => String(route.params.id))
useHead({
  title: computed(() => {
    const name = typeName(type.value)
    return name ? `${name} · Types · Pokédex · MyVGC` : 'Pokédex · MyVGC'
  }),
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <ListBackLink :to="pokedexTypesPath">Types</ListBackLink>
    <PokedexTypeEntry :type="type" />
  </div>
</template>
