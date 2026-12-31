<script setup lang="ts">
// PROTOTYPE (MYVGC-966): a dense, sortable table of Tournaments for the desktop Dashboard.
import { EVENT_TIER_LABELS, formatRecord, type TournamentView } from '@myvgc/core/schema'
import { useQuery } from '@tanstack/vue-query'
import { formatDates, ordinal } from '@/lib/format'
import { tournamentPath, tournamentsPath } from '@/lib/paths'

const tournaments = useQuery({
  queryKey: ['tournaments'],
  queryFn: () => $fetch<TournamentView[]>('/api/tournaments'),
})

type Key = 'date' | 'name' | 'placement'
const sort = ref<{ key: Key; down: boolean }>({ key: 'date', down: true })
const by = (key: Key) =>
  (sort.value = { key, down: sort.value.key === key ? !sort.value.down : key === 'date' })
const tier = ref('')
const tiers = computed(() => [...new Set((tournaments.data.value ?? []).map((t) => t.eventTier))])
const rows = computed(() => {
  const { key, down } = sort.value
  const value = (t: TournamentView) =>
    key === 'date' ? t.startDate : key === 'name' ? t.name : (t.placement ?? Infinity)
  return (tournaments.data.value ?? [])
    .filter((t) => !tier.value || t.eventTier === tier.value)
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)]
      return (x < y ? -1 : x > y ? 1 : 0) * (down ? -1 : 1)
    })
    .slice(0, 15)
})
const COLUMNS: { key?: Key; label: string; right?: boolean }[] = [
  { key: 'date', label: 'Date' },
  { key: 'name', label: 'Tournament' },
  { label: 'Event tier' },
  { label: 'Team' },
  { label: 'Record', right: true },
  { key: 'placement', label: 'Placement', right: true },
]
</script>

<template>
  <section aria-labelledby="recent-title" class="data-box overflow-hidden">
    <div class="data-band flex flex-wrap items-center gap-2 px-2.5 py-2">
      <h2 id="recent-title" class="mr-auto text-lg">Tournaments</h2>
      <Button
        v-for="t in ['', ...tiers]"
        :key="t"
        size="xs"
        :variant="tier === t ? 'default' : 'outline'"
        :aria-pressed="tier === t"
        @click="tier = t"
      >
        {{ t ? EVENT_TIER_LABELS[t as keyof typeof EVENT_TIER_LABELS] : 'All' }}
      </Button>
      <NuxtLink :to="tournamentsPath" class="text-muted-foreground text-xs underline">
        Open list
      </NuxtLink>
    </div>
    <table class="data-table text-sm">
      <thead class="text-muted-foreground">
        <tr>
          <th
            v-for="c in COLUMNS"
            :key="c.label"
            scope="col"
            :class="c.right ? 'text-right' : 'text-left'"
          >
            <button
              v-if="c.key"
              type="button"
              class="underline-offset-2 hover:underline"
              @click="by(c.key)"
            >
              {{ c.label }}{{ sort.key === c.key ? (sort.down ? ' ↓' : ' ↑') : '' }}
            </button>
            <template v-else>{{ c.label }}</template>
          </th>
        </tr>
      </thead>
      <tbody class="divide-y">
        <tr v-for="t in rows" :key="t.id" class="hover:bg-secondary">
          <td class="text-muted-foreground whitespace-nowrap">{{ formatDates(t.startDate) }}</td>
          <td>
            <NuxtLink :to="tournamentPath(t.id)" class="block py-2 font-semibold hover:underline">{{
              t.name
            }}</NuxtLink>
          </td>
          <td>{{ EVENT_TIER_LABELS[t.eventTier] }}</td>
          <td>{{ t.team?.name ?? '—' }}</td>
          <td class="figure text-right text-lg">
            {{ t.rounds.length ? formatRecord(t.record.swiss) : '—' }}
          </td>
          <td class="figure text-right text-lg">{{ t.placement ? ordinal(t.placement) : '—' }}</td>
        </tr>
        <tr v-if="!rows.length">
          <td colspan="6" class="text-muted-foreground py-3">
            {{ tournaments.isPending.value ? 'Loading…' : 'No Tournaments yet' }}
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
