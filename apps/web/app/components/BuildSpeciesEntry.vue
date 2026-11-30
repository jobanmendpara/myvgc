<script setup lang="ts">
import { pokedexSpeciesPath } from '@/lib/paths'

/**
 * Beside the build editor on a wide screen (DEV-302): the species' compact Pokédex entry, with a
 * link to the full entry in a new tab, or what will appear here until a species is picked.
 */
defineProps<{
  /** The build's species, or null before one is picked. */
  species: string | null
}>()
</script>

<template>
  <div class="flex flex-col gap-3">
    <template v-if="species">
      <PokedexSpeciesEntry :species="species" compact />
      <NuxtLink
        :to="pokedexSpeciesPath(species)"
        target="_blank"
        class="text-primary self-start text-sm font-medium hover:underline"
        data-testid="full-entry-link"
        >Open the full entry ↗</NuxtLink
      >
    </template>
    <p
      v-else
      class="text-muted-foreground rounded-lg border border-dashed p-4 text-sm"
      data-testid="entry-placeholder"
    >
      Pick a species to see its Pokédex entry here: its types, abilities, base stats and Type
      matchups.
    </p>
  </div>
</template>
