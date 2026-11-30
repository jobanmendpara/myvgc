<script setup lang="ts">
import {
  MATCHUP_MULTIPLIERS,
  type MatchupMultiplier,
  type TypeId,
  typeMatchups,
} from '@myvgc/core/schema'

/**
 * One or two types' Type matchups (damage taken), grouped 4× / 2× / ½× / ¼× / 0×, as a species'
 * Pokédex entry and the Types page show them. ×1 isn't listed.
 */
const props = defineProps<{
  types: readonly [TypeId] | readonly [TypeId, TypeId]
  /** Type icons with their names, as pills. */
  labelled?: boolean
}>()

// Written as the glossary writes Type matchups.
const MULTIPLIER_LABELS: Record<Exclude<MatchupMultiplier, 1>, string> = {
  4: '4×',
  2: '2×',
  0.5: '½×',
  0.25: '¼×',
  0: '0×',
}

const groups = computed(() => {
  const found = typeMatchups(props.types)
  return MATCHUP_MULTIPLIERS.filter(
    (multiplier): multiplier is Exclude<MatchupMultiplier, 1> => multiplier !== 1,
  )
    .map((multiplier) => ({ multiplier, types: found[multiplier] }))
    .filter((group) => group.types.length > 0)
})
</script>

<template>
  <dl class="flex flex-col gap-1.5">
    <div
      v-for="group in groups"
      :key="group.multiplier"
      class="flex items-start gap-3"
      :data-multiplier="group.multiplier"
    >
      <dt
        class="w-8 shrink-0 pt-0.5 text-sm font-semibold tabular-nums"
        :class="
          group.multiplier > 1
            ? 'text-red-600 dark:text-red-400'
            : 'text-emerald-600 dark:text-emerald-400'
        "
      >
        {{ MULTIPLIER_LABELS[group.multiplier] }}
      </dt>
      <dd class="flex flex-wrap gap-1">
        <TypeIcon v-for="type in group.types" :key="type" :type="type" :labelled="labelled" />
      </dd>
    </div>
  </dl>
</template>
