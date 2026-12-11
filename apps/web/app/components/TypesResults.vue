<script setup lang="ts">
import { type TypeId, typeAttacks, typeName } from '@myvgc/core/schema'
import { multiplierLabel } from '@/lib/format'

/**
 * One or two types' Type matchups (damage taken), then what each one hits, as the Types page
 * shows its picks and a type's Pokédex entry shows its type. The rules come from core, so it
 * works with no signal.
 */
const props = defineProps<{
  types: readonly TypeId[]
  /** Type icons with their names, as pills. */
  labelled?: boolean
  /** The sections' heading level: h3 under the Types page's picks, h2 in a type's entry. */
  heading?: 'h2' | 'h3'
}>()

const ATTACK_GROUPS = [
  { value: 2, label: 'Super effective' },
  { value: 0.5, label: 'Not very effective' },
  { value: 0, label: 'No effect' },
] as const
const attacks = computed(() =>
  props.types.map((type) => ({
    type,
    groups: ATTACK_GROUPS.map((group) => ({
      ...group,
      types: typeAttacks(type)[group.value],
    })).filter((group) => group.types.length > 0),
  })),
)
const id = useId()
</script>

<template>
  <div class="flex flex-col gap-5">
    <section :aria-labelledby="`${id}-matchups`" class="flex flex-col gap-2">
      <component
        :is="heading ?? 'h3'"
        :id="`${id}-matchups`"
        class="text-muted-foreground text-xs font-semibold tracking-wide uppercase"
      >
        Type matchups <span class="font-normal normal-case">(damage taken)</span>
      </component>
      <TypeMatchupsList :types="types" :labelled="labelled" linked data-testid="types-matchups" />
    </section>
    <section
      v-for="{ type, groups } in attacks"
      :key="type"
      :aria-labelledby="`${id}-attacks-${type}`"
      class="flex flex-col gap-2"
      :data-testid="`types-attacks-${type}`"
    >
      <component
        :is="heading ?? 'h3'"
        :id="`${id}-attacks-${type}`"
        class="text-muted-foreground text-xs font-semibold tracking-wide uppercase"
      >
        {{ typeName(type) }} attacks
      </component>
      <dl class="flex flex-col gap-1.5">
        <div
          v-for="group in groups"
          :key="group.value"
          class="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3"
        >
          <dt class="text-muted-foreground w-44 shrink-0 text-xs sm:pt-1">
            {{ group.label }} ({{ multiplierLabel(group.value) }})
          </dt>
          <dd class="flex flex-wrap gap-1">
            <TypeLink v-for="hit in group.types" :key="hit" :type="hit" :labelled="labelled" />
          </dd>
        </div>
      </dl>
    </section>
  </div>
</template>
