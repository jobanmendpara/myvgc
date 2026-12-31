<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { newTeamPath, newTournamentPath, pokedexTypesPath } from '@/lib/paths'

// The four shortcut cards at the top of the desktop Dashboard (MYVGC-967). Statistics carries
// the Dashboard's filters over.
const props = defineProps<{ statisticsTo: RouteLocationRaw }>()

const cards = computed(() => [
  { to: newTournamentPath, title: 'Log a Tournament', note: 'Start recording Rounds' },
  { to: newTeamPath, title: 'Add a Team', note: 'Paste, screenshot or build' },
  { to: props.statisticsTo, title: 'Statistics', note: 'Where you win and lose' },
  { to: pokedexTypesPath, title: 'Type chart', note: 'Check a matchup' },
])
</script>

<template>
  <nav aria-label="Shortcuts" class="grid gap-3">
    <NuxtLink
      v-for="card in cards"
      :key="card.title"
      :to="card.to"
      class="bg-card hover:bg-secondary focus-visible:outline-ring flex flex-col justify-center rounded-lg border p-4 focus-visible:outline-3 focus-visible:outline-solid"
    >
      <span class="font-heading text-xl font-bold uppercase">{{ card.title }}</span>
      <span class="text-muted-foreground text-sm">{{ card.note }}</span>
    </NuxtLink>
  </nav>
</template>
