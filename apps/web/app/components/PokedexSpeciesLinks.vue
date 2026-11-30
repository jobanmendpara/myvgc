<script setup lang="ts">
import type { Named } from '@myvgc/core/schema'
import { pokedexSpeciesPath } from '@/lib/paths'

/** Species and forms, each a link to its Pokédex entry with its Sprite, in columns. */
defineProps<{ species: Named[] }>()
</script>

<template>
  <ul class="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-3 gap-y-0.5 text-sm">
    <li v-for="entry in species" :key="entry.id">
      <NuxtLink
        :to="pokedexSpeciesPath(entry.id)"
        class="focus-visible:ring-ring/50 flex items-center gap-1.5 rounded-sm py-0.5 outline-none hover:underline focus-visible:ring-3"
      >
        <Sprite :species="entry.id" surface="pokedex-form" />
        <span class="truncate" :title="entry.name">{{ entry.name }}</span>
      </NuxtLink>
    </li>
  </ul>
</template>
