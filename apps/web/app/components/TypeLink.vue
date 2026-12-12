<script setup lang="ts">
import type { TypeId } from '@myvgc/core/schema'
import { pokedexTypesPickPath } from '@/lib/paths'

/**
 * A Type icon that opens the Pokédex's Types page with the type picked, so the type chart shows
 * it and the Pokémon tab lists that type's Pokémon. The type is in the link's address, so it
 * works from a new tab too. The icon keeps its own look and name.
 */
defineProps<{
  type: TypeId
  /** The icon with its name, as a pill. */
  labelled?: boolean
  /** In CSS px. */
  size?: number
}>()
</script>

<template>
  <NuxtLink
    :to="pokedexTypesPickPath(type)"
    class="focus-visible:ring-ring/50 rounded-full outline-none hover:opacity-80 focus-visible:ring-3"
  >
    <TypeIcon :type="type" :labelled="labelled" :size="size" />
  </NuxtLink>
</template>
