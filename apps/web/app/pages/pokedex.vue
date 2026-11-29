<script setup lang="ts">
// The Pokédex (DEV-298): its list column, and each Pokédex entry beside it on wide screens or as
// its own page on a phone. It holds no User data and works from what is on the device (ADR 17).
definePageMeta({ listDetail: true })
useHead({ title: 'Pokédex · MyVGC' })
</script>

<template>
  <ListDetail base="/pokedex" label="Pokédex" placeholder="Select a Pokémon">
    <template #list="{ wide }">
      <PokedexColumn :wide="wide" />
    </template>
    <NuxtPage />
  </ListDetail>
</template>
