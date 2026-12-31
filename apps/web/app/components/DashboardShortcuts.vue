<script setup lang="ts">
// PROTOTYPE (MYVGC-966): the four shortcut cards beside the Latest Tournament on desktop.
import { newTeamPath, newTournamentPath, pokedexTypesPath, statisticsPath } from '@/lib/paths'

const CARDS = [
  { to: newTournamentPath, title: 'Log a Tournament', note: 'Start recording Rounds' },
  { to: newTeamPath, title: 'Add a Team', note: 'Paste, screenshot or build' },
  { to: statisticsPath, title: 'Statistics', note: 'Where you win and lose' },
  { to: pokedexTypesPath, title: 'Type chart', note: 'Check a matchup' },
]
</script>

<template>
  <nav aria-label="Shortcuts" class="grid grid-cols-2 gap-3">
    <NuxtLink
      v-for="card in CARDS"
      :key="card.to"
      :to="card.to"
      class="bg-card hover:bg-secondary focus-visible:outline-ring flex flex-col justify-center rounded-lg border p-4 focus-visible:outline-3 focus-visible:outline-solid"
    >
      <span class="font-heading text-xl font-bold uppercase">{{ card.title }}</span>
      <span class="text-muted-foreground text-sm">{{ card.note }}</span>
    </NuxtLink>
  </nav>
</template>
