<script setup lang="ts">
import { moveTargetLabel, type TypeId } from '@myvgc/core/schema'
import { MOVE_TYPE_ICON_SIZE } from '@/lib/icons'
import { pokedexAbilityPath, pokedexItemPath, pokedexMovePath } from '@/lib/paths'
import type { DetailKind } from '@/lib/details'

/**
 * What a Short card holds (DEV-303): a move's Type icon, name, category, power, accuracy, PP,
 * priority when it isn't 0, and short description; an item's or ability's name and short
 * description; or a Pokémon's Type matchups ("Damage taken"). A move, item or ability card ends
 * with a link to its Pokédex entry, unless `noLink` (the build editor's pickers, where following
 * it would leave the build being edited).
 *
 * A Full card (the Full card Details style, DEV-306) also has a move's target and contact and the
 * long description when it says more, and shows Type matchups as labelled pills.
 *
 * Everything comes from the device (ADR 17), so it works with no signal once the names list and
 * the Pokédex's details are there; until the details arrive, the parts they hold show "…".
 */
const props = defineProps<{
  kind: DetailKind
  /** The move's, item's or ability's Showdown ID. */
  id?: string
  /** For Type matchups: the Pokémon's one or two types. */
  types?: readonly TypeId[]
  noLink?: boolean
  /** A Full card, with every detail. */
  full?: boolean
}>()

const names = useChampionsNames()
const pokedex = useChampionsPokedex()
const move = useMoveNumbers(() => (props.kind === 'moves' ? (props.id ?? '') : ''))

const name = computed(() =>
  props.kind !== 'types' && props.id ? names.data.value?.[props.kind][props.id] : undefined,
)
const described = computed(() => {
  if (props.kind === 'types' || !props.id) return undefined
  return pokedex.data.value?.[props.kind][props.id]
})
const moveDetails = computed(() => (props.kind === 'moves' ? move.details.value : undefined))
const entryPath = computed(() => {
  if (props.noLink || !props.id) return undefined
  if (props.kind === 'moves') return pokedexMovePath(props.id)
  if (props.kind === 'items') return pokedexItemPath(props.id)
  if (props.kind === 'abilities') return pokedexAbilityPath(props.id)
  return undefined
})
</script>

<template>
  <div
    class="flex flex-col gap-2 text-sm"
    :data-testid="`short-card-${kind}`"
    :data-full="full ? '' : undefined"
  >
    <template v-if="kind === 'types'">
      <p
        class="font-heading bg-secondary -mx-(--card-pad,--spacing(3)) -mt-(--card-pad,--spacing(3)) border-b px-(--card-pad,--spacing(3)) py-2 text-sm font-bold tracking-[0.05em] uppercase"
      >
        Damage taken
      </p>
      <TypeMatchupsList :types="types ?? []" :size="18" :labelled="full" />
    </template>

    <template v-else>
      <div
        class="bg-secondary -mx-(--card-pad,--spacing(3)) -mt-(--card-pad,--spacing(3)) border-b px-(--card-pad,--spacing(3)) py-2 flex items-center gap-1.5"
      >
        <TypeIcon
          v-if="kind === 'moves'"
          :type="id ? names.data.value?.moveTypes[id] : undefined"
          :size="MOVE_TYPE_ICON_SIZE"
        />
        <ItemIcon v-else-if="kind === 'items' && id" :item="id" />
        <span class="font-heading text-lg leading-tight font-bold tracking-[0.05em] uppercase">{{
          name ?? id
        }}</span>
      </div>
      <p
        v-if="kind === 'moves'"
        class="text-muted-foreground flex flex-wrap gap-x-2 text-xs tabular-nums"
        data-testid="short-card-move-numbers"
      >
        <span>{{ move.details.value?.category ?? '…' }}</span>
        <span>Power {{ move.power.value }}</span>
        <span>Accuracy {{ move.accuracy.value }}</span>
        <span>{{ move.pp.value }} PP</span>
        <span v-if="move.details.value?.priority"
          >Priority {{ move.details.value.priority > 0 ? '+' : ''
          }}{{ move.details.value.priority }}</span
        >
      </p>
      <template v-if="described">
        <p>{{ described.shortDesc }}</p>
        <template v-if="full">
          <p
            v-if="moveDetails"
            class="text-muted-foreground text-xs"
            data-testid="short-card-move-target"
          >
            {{ moveTargetLabel(moveDetails.target) }} ·
            {{ moveDetails.contact ? 'Makes contact' : 'No contact' }}
          </p>
          <p
            v-if="described.desc !== described.shortDesc"
            class="text-muted-foreground text-xs leading-relaxed"
            data-testid="short-card-long-description"
          >
            {{ described.desc }}
          </p>
        </template>
      </template>
      <p v-else-if="pokedex.isPending.value" class="text-muted-foreground text-xs">Loading…</p>
      <p v-else class="text-muted-foreground text-xs">
        The details load once this device has had a signal.
      </p>
      <NuxtLink
        v-if="entryPath"
        :to="entryPath"
        class="text-primary focus-visible:ring-ring/50 self-start rounded-sm text-xs font-medium outline-none hover:underline focus-visible:ring-3"
      >
        Pokédex entry →
      </NuxtLink>
    </template>
  </div>
</template>
