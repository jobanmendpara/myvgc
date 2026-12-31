<script setup lang="ts">
// The Pokédex (DEV-298): its list column, and each Pokédex entry beside it on wide screens or as
// its own page on a phone. It holds no User data and works from what is on the device (ADR 17).
import { pokedexPath } from '@/lib/paths'
definePageMeta({ listDetail: true })
useHead({ title: 'Pokédex · MyVGC' })

// The empty pane names what the open tab lists (PokedexColumn keeps the tab).
const tab = usePokedexTab()
const placeholder = computed(
  () => POKEDEX_TABS.find(({ kind }) => kind === tab.value)?.placeholder ?? 'Select a Pokémon',
)
</script>

<template>
  <ListDetail :base="pokedexPath" label="Pokédex" :placeholder="placeholder">
    <template #list="{ wide }">
      <PokedexColumn :wide="wide" />
    </template>
    <NuxtPage />
  </ListDetail>
</template>
