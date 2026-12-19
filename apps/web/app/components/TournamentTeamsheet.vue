<script setup lang="ts">
import type { TournamentView } from '@myvgc/core/schema'

// Placeholder while the API changes to read uploaded Teamsheets instead of storing them (ADR 49,
// MYVGC-877). The Upload and Download card replaces it.
defineProps<{
  tournament: TournamentView
  /** The server doesn't have the Tournament yet. */
  unsynced?: boolean
}>()
</script>

<template>
  <section
    aria-labelledby="teamsheet-title"
    class="flex flex-col gap-3"
    data-testid="tournament-teamsheet"
  >
    <h2 id="teamsheet-title" class="font-semibold">Teamsheet</h2>
  </section>
</template>
