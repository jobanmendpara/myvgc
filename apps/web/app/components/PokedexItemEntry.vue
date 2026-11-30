<script setup lang="ts">
import { LARGE_ITEM_ICON_SIZE } from '@/lib/icons'
import { pokedexSpeciesPath } from '@/lib/paths'

/**
 * An item's Pokédex entry: its Item icon and name, the short and long descriptions, and for a
 * Mega Stone, a link to the Mega (or Megas) it makes. The descriptions wait for the Pokédex's
 * details, which load in the background (ADR 17).
 */
const props = defineProps<{
  /** The item's Showdown ID, such as `sitrusberry`. */
  item: string
}>()

const names = useChampionsNames()
const pokedex = useChampionsPokedex()

const name = computed(() => names.data.value?.items[props.item])
const details = computed(() => pokedex.data.value?.items[props.item])
</script>

<template>
  <PokedexEntryShell
    :name="name"
    noun="item"
    :entry-id="item"
    :has-details="!!details"
    testid="pokedex-item-entry"
  >
    <header class="flex items-center gap-3">
      <ItemIcon :item="item" :size="LARGE_ITEM_ICON_SIZE * 2" />
      <div class="flex min-w-0 flex-col">
        <span class="text-muted-foreground text-xs">{{
          details?.megas ? 'Mega Stone' : 'Item'
        }}</span>
        <h1 class="text-2xl font-semibold break-words">{{ name }}</h1>
      </div>
    </header>

    <template v-if="details" #details>
      <PokedexInDetail :entry="details" />

      <section v-if="details.megas" class="flex flex-col gap-2">
        <h2 class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Mega Evolution
        </h2>
        <ul class="flex flex-col gap-1">
          <li v-for="mega in details.megas" :key="mega">
            <NuxtLink
              :to="pokedexSpeciesPath(mega)"
              class="focus-visible:ring-ring/50 inline-flex items-center gap-2 rounded-sm font-medium outline-none hover:underline focus-visible:ring-3"
              data-testid="pokedex-mega"
            >
              <Sprite :species="mega" surface="pokedex-row" />
              {{ names.data.value?.species[mega] ?? mega }}
            </NuxtLink>
          </li>
        </ul>
      </section>
    </template>
  </PokedexEntryShell>
</template>
