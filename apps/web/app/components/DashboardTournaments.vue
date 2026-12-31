<script setup lang="ts">
import {
  type AppliedFilters,
  EVENT_TIERS,
  EVENT_TIER_LABELS,
  type EventTier,
  filterTournaments,
  formatRecord,
  sortTournaments,
  type TournamentSortKey,
  type TournamentView,
} from '@myvgc/core/schema'
import { useQuery } from '@tanstack/vue-query'
import { SHAPES, SLANT_CHOICE } from '@/lib/controls'
import { formatDates, ordinal } from '@/lib/format'
import { tournamentPath, tournamentsPath } from '@/lib/paths'

// The desktop Dashboard's table of Tournaments (MYVGC-967): the ones the Dashboard's filters
// keep, sortable by column, with a quick Event tier filter of its own.
const props = defineProps<{ filters: AppliedFilters }>()

const SHOWN = 15

const tournaments = useQuery({
  queryKey: ['tournaments'],
  queryFn: () => $fetch<TournamentView[]>('/api/tournaments'),
})
const { loading, waitingOffline } = useFirstLoad(tournaments)

const filtered = computed(() => filterTournaments(tournaments.data.value ?? [], props.filters))
const tiers = computed(() =>
  EVENT_TIERS.filter((tier) => filtered.value.some((t) => t.eventTier === tier)),
)
const picked = ref<EventTier | ''>('')
// A tier the filters no longer keep falls back to every tier.
const tier = computed(() =>
  picked.value && tiers.value.includes(picked.value) ? picked.value : '',
)

const sort = ref<{ key: TournamentSortKey; direction: 'asc' | 'desc' }>({
  key: 'date',
  direction: 'desc',
})
function sortBy(key: TournamentSortKey) {
  const { direction } = sort.value
  sort.value = {
    key,
    direction:
      sort.value.key === key
        ? direction === 'asc'
          ? 'desc'
          : 'asc'
        : key === 'date'
          ? 'desc'
          : 'asc',
  }
}

const rows = computed(() =>
  sortTournaments(
    filtered.value.filter((t) => !tier.value || t.eventTier === tier.value),
    sort.value.key,
    sort.value.direction,
  ),
)

const COLUMNS: { key?: TournamentSortKey; label: string; right?: boolean }[] = [
  { key: 'date', label: 'Date' },
  { key: 'name', label: 'Tournament' },
  { label: 'Event tier' },
  { label: 'Team' },
  { label: 'Record', right: true },
  { key: 'placement', label: 'Placement', right: true },
]
const ariaSort = (key?: TournamentSortKey) =>
  key && sort.value.key === key
    ? sort.value.direction === 'asc'
      ? 'ascending'
      : 'descending'
    : undefined
</script>

<template>
  <section
    aria-labelledby="tournaments-title"
    class="data-box overflow-hidden"
    data-testid="dashboard-tournaments"
  >
    <div class="data-band flex flex-wrap items-center gap-x-3 gap-y-2 px-2.5 py-2">
      <h2 id="tournaments-title" class="mr-auto text-lg">Tournaments</h2>
      <fieldset v-if="tiers.length > 1" class="flex flex-wrap gap-2 px-1">
        <legend class="sr-only">Event tier in this table</legend>
        <label
          v-for="value in ['' as const, ...tiers]"
          :key="value"
          :class="[SLANT_CHOICE, SHAPES.unslanted, 'min-h-7 px-2.5 text-sm']"
        >
          <input
            v-model="picked"
            type="radio"
            name="table-event-tier"
            class="sr-only"
            :value="value"
            :checked="tier === value"
          />
          {{ value ? EVENT_TIER_LABELS[value] : 'All' }}
        </label>
      </fieldset>
      <NuxtLink :to="tournamentsPath" class="text-muted-foreground text-xs underline">
        Open list
      </NuxtLink>
    </div>

    <p v-if="waitingOffline" class="text-muted-foreground p-2.5 text-sm">
      Offline, nothing saved yet. Your Tournaments will show when you're back online.
    </p>
    <div
      v-else-if="tournaments.isError.value && !tournaments.data.value"
      class="flex flex-wrap items-center justify-between gap-2 p-2.5 text-sm"
      role="alert"
    >
      <span class="text-destructive">Couldn't load your Tournaments.</span>
      <Button variant="outline" size="sm" @click="tournaments.refetch()">Try again</Button>
    </div>
    <template v-else>
      <p v-if="loading" role="status" class="sr-only">Loading your Tournaments</p>
      <table class="data-table text-sm" :aria-busy="loading">
        <thead class="text-muted-foreground">
          <tr>
            <th
              v-for="column in COLUMNS"
              :key="column.label"
              scope="col"
              :class="column.right ? 'text-right' : 'text-left'"
              :aria-sort="ariaSort(column.key)"
            >
              <button
                v-if="column.key"
                type="button"
                class="focus-visible:ring-ring/50 underline-offset-2 outline-none hover:underline focus-visible:ring-3"
                @click="sortBy(column.key)"
              >
                {{ column.label
                }}<span v-if="sort.key === column.key" aria-hidden="true">{{
                  sort.direction === 'asc' ? ' ↑' : ' ↓'
                }}</span>
              </button>
              <template v-else>{{ column.label }}</template>
            </th>
          </tr>
        </thead>
        <tbody class="divide-y">
          <template v-if="loading">
            <tr v-for="n in 5" :key="n" aria-hidden="true">
              <td v-for="column in COLUMNS" :key="column.label" class="h-10">
                <Skeleton class="h-3.5 w-full max-w-24" :class="{ 'ml-auto': column.right }" />
              </td>
            </tr>
          </template>
          <template v-else>
            <tr v-for="t in rows.slice(0, SHOWN)" :key="t.id" class="hover:bg-secondary h-10">
              <td class="text-muted-foreground">{{ formatDates(t.startDate) }}</td>
              <td>
                <NuxtLink
                  :to="tournamentPath(t.id)"
                  class="focus-visible:ring-ring/50 block py-2 font-semibold break-words outline-none hover:underline focus-visible:ring-3"
                >
                  {{ t.name }}
                </NuxtLink>
              </td>
              <td>{{ EVENT_TIER_LABELS[t.eventTier] }}</td>
              <td class="break-words">{{ t.team?.name ?? '—' }}</td>
              <td class="figure text-right text-lg">
                {{ t.rounds.length ? formatRecord(t.record.swiss) : '—' }}
              </td>
              <td class="figure text-right text-lg">
                <Badge v-if="t.upcoming">Upcoming</Badge>
                <template v-else>{{ t.placement ? ordinal(t.placement) : '—' }}</template>
              </td>
            </tr>
            <tr v-if="!rows.length">
              <td :colspan="COLUMNS.length" class="text-muted-foreground py-3">
                No Tournaments match these filters.
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <p v-if="rows.length > SHOWN" class="text-muted-foreground border-t px-2.5 py-2 text-xs">
        Showing {{ SHOWN }} of {{ rows.length }}.
      </p>
    </template>
  </section>
</template>
