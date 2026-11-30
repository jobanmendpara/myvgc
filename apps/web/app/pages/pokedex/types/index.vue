<script setup lang="ts">
import { togglePickedType, type TypeId, typeAttacks, typeName, TYPES } from '@myvgc/core/schema'
import { focus } from '@/lib/list-style-look'

// The Pokédex's Types page, in the Chart layout (DEV-301): a picker for up to two types, their Type
// matchups and what each one hits, above the whole type chart. The rules come from core, so it
// works with no signal.
useHead({ title: 'Types · Pokédex · MyVGC' })

// The picks last for the session, like the Pokémon tab's type filter.
const picked = useState<TypeId[]>('pokedex-types-picked', () => [])

const pair = computed(() => {
  const [first, second] = picked.value
  if (!first) return undefined
  return second ? ([first, second] as const) : ([first] as const)
})
const pairName = computed(() => picked.value.map(typeName).join(' / '))

const ATTACK_GROUPS = [
  { value: 2, label: 'Super effective (2×)' },
  { value: 0.5, label: 'Not very effective (½×)' },
  { value: 0, label: 'No effect (0×)' },
] as const
const attacks = computed(() =>
  picked.value.map((type) => ({
    type,
    groups: ATTACK_GROUPS.map((group) => ({
      ...group,
      types: typeAttacks(type)[group.value],
    })).filter((group) => group.types.length > 0),
  })),
)
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <ListBackLink to="/pokedex">Pokédex</ListBackLink>
    <h1 class="text-2xl font-semibold">Types</h1>

    <div class="flex flex-col gap-2">
      <div class="flex items-center gap-3 text-sm">
        <span id="types-picker-label" class="text-muted-foreground">Pick one or two types</span>
        <button
          v-if="picked.length"
          type="button"
          class="text-primary rounded-sm text-sm hover:underline"
          :class="focus"
          @click="picked = []"
        >
          Clear
        </button>
      </div>
      <div
        role="group"
        aria-labelledby="types-picker-label"
        class="flex flex-wrap gap-1"
        data-testid="types-picker"
      >
        <button
          v-for="type in TYPES"
          :key="type.id"
          type="button"
          class="rounded-[26%] p-0.5 transition-opacity"
          :class="[
            focus,
            picked.includes(type.id)
              ? 'ring-primary ring-2'
              : picked.length === 2
                ? 'opacity-40 hover:opacity-100'
                : '',
          ]"
          :aria-pressed="picked.includes(type.id)"
          @click="picked = togglePickedType(picked, type.id)"
        >
          <TypeIcon :type="type.id" :size="28" />
        </button>
      </div>
    </div>

    <section
      v-if="pair"
      aria-labelledby="types-picked-heading"
      class="flex flex-col gap-5 rounded-lg border p-4"
      data-testid="types-results"
    >
      <h2 id="types-picked-heading" class="flex items-center gap-2 font-semibold">
        <span class="flex gap-0.5" aria-hidden="true">
          <TypeIcon v-for="type in picked" :key="type" :type="type" />
        </span>
        {{ pairName }}
      </h2>
      <section aria-labelledby="types-matchups-heading" class="flex flex-col gap-2">
        <h3
          id="types-matchups-heading"
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase"
        >
          Type matchups <span class="font-normal normal-case">(damage taken)</span>
        </h3>
        <TypeMatchupsList :types="pair" data-testid="types-matchups" />
      </section>
      <section
        v-for="{ type, groups } in attacks"
        :key="type"
        :aria-labelledby="`types-attacks-${type}`"
        class="flex flex-col gap-2"
        :data-testid="`types-attacks-${type}`"
      >
        <h3
          :id="`types-attacks-${type}`"
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase"
        >
          {{ typeName(type) }} attacks
        </h3>
        <dl class="flex flex-col gap-1.5">
          <div
            v-for="group in groups"
            :key="group.value"
            class="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3"
          >
            <dt class="text-muted-foreground w-44 shrink-0 text-xs sm:pt-1">{{ group.label }}</dt>
            <dd class="flex flex-wrap gap-1">
              <TypeIcon v-for="hit in group.types" :key="hit" :type="hit" />
            </dd>
          </div>
        </dl>
      </section>
    </section>

    <TypeChart :picked="picked" />
  </div>
</template>
