<script setup lang="ts">
import { ChevronRightIcon } from '@lucide/vue'
import { typeAttacks, typeMatchups, TYPES } from '@myvgc/core/schema'
import { pokedexTypePath } from '@/lib/paths'

/**
 * The Types page's List layout: a row per type with what it hits hard (×2) and what it's weak to
 * (takes ×2 from), each row opening the type's Pokédex entry. The type's name is the link, and it
 * stretches over the whole row, so the icons in the row keep their own names for screen readers.
 */
const rows = TYPES.map((type) => ({
  ...type,
  hitsHard: typeAttacks(type.id)[2],
  weakTo: typeMatchups([type.id])[2],
}))
</script>

<template>
  <ul class="divide-y rounded-lg border" data-testid="types-list">
    <li
      v-for="row in rows"
      :key="row.id"
      class="hover:bg-muted has-[a:focus-visible]:ring-ring/50 relative flex flex-col gap-1.5 p-3 first:rounded-t-lg last:rounded-b-lg has-[a:focus-visible]:ring-3 sm:flex-row sm:items-center sm:gap-4"
      :data-testid="`types-row-${row.id}`"
    >
      <NuxtLink
        :to="pokedexTypePath(row.id)"
        class="w-28 shrink-0 outline-none after:absolute after:inset-0"
      >
        <TypeIcon :type="row.id" labelled />
      </NuxtLink>
      <span class="flex flex-1 flex-wrap items-center gap-1 text-xs">
        <span class="text-muted-foreground w-20">Hits hard</span>
        <TypeIcon v-for="type in row.hitsHard" :key="type" :type="type" :size="18" />
        <span v-if="!row.hitsHard.length" class="text-muted-foreground">Nothing</span>
      </span>
      <span class="flex flex-1 flex-wrap items-center gap-1 text-xs">
        <span class="text-muted-foreground w-20">Weak to</span>
        <TypeIcon v-for="type in row.weakTo" :key="type" :type="type" :size="18" />
      </span>
      <ChevronRightIcon
        aria-hidden="true"
        class="text-muted-foreground absolute top-3 right-3 size-4 sm:static"
      />
    </li>
  </ul>
</template>
