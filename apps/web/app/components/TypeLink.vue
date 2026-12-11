<script setup lang="ts">
import type { TypeId } from '@myvgc/core/schema'
import { pokedexTypesPath } from '@/lib/paths'

/**
 * A Type icon that opens the Pokédex's Types page with the type picked, so the type chart shows
 * it, and with the Pokémon tab filtered to it, so the list holds that type's Pokémon. The icon
 * keeps its own look and name; the link has the same accessible name (the type's).
 */
const props = defineProps<{
  type: TypeId
  /** The icon with its name, as a pill. */
  labelled?: boolean
  /** In CSS px. */
  size?: number
}>()

const typesPagePicks = usePickedTypes(PICKED_TYPES_KEYS.typesPage)
const speciesPicks = usePickedTypes(PICKED_TYPES_KEYS.speciesFilter)
const tab = usePokedexTab()

function open() {
  typesPagePicks.value = [props.type]
  speciesPicks.value = [props.type]
  tab.value = 'species'
}
</script>

<template>
  <NuxtLink
    :to="pokedexTypesPath"
    class="focus-visible:ring-ring/50 rounded-full outline-none hover:opacity-80 focus-visible:ring-3"
    @click="open"
  >
    <TypeIcon :type="type" :labelled="labelled" :size="size" />
  </NuxtLink>
</template>
