<script setup lang="ts">
import { MATCHUP_MULTIPLIERS, type TypeId, typeMatchups } from '@myvgc/core/schema'
import { multiplierLabel } from '@/lib/format'
import TypeIcon from './TypeIcon.vue'
import TypeLink from './TypeLink.vue'

/**
 * One or two types' Type matchups (damage taken), grouped 4× / 2× / ½× / ¼× / 0×, as a species'
 * Pokédex entry and the Types page show them. 1× isn't listed, and with no types nothing shows.
 */
const props = defineProps<{
  /** One or two types; only the first two count. */
  types: readonly TypeId[]
  /** Type icons with their names, as pills. */
  labelled?: boolean
  /** Each Type icon's size in CSS px, smaller in a Short card. */
  size?: number
  /** Each Type icon opens the Types page with that type picked (not in a Short card). */
  linked?: boolean
}>()

const groups = computed(() => {
  const [first, second] = props.types
  if (!first) return []
  const found = typeMatchups(second ? [first, second] : [first])
  return MATCHUP_MULTIPLIERS.filter((multiplier) => multiplier !== 1)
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
        {{ multiplierLabel(group.multiplier) }}
      </dt>
      <dd class="flex flex-wrap gap-1">
        <component
          :is="linked ? TypeLink : TypeIcon"
          v-for="type in group.types"
          :key="type"
          :type="type"
          :labelled="labelled"
          :size="size"
        />
      </dd>
    </div>
  </dl>
</template>
