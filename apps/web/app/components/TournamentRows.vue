<script setup lang="ts">
import {
  EVENT_TIER_LABELS,
  type ListStyle,
  type TournamentView,
  formatRecord,
  groupTournaments,
} from '@myvgc/core/schema'
import { formatDates, ordinal, regulationLabel } from '@/lib/format'
import { syncEdge, tournamentMarks } from '@/lib/outbox-view'
import { tournamentPath } from '@/lib/paths'

// The rows of the Tournaments list, and what a row shows in each List style. Compact: the name
// and one fact (Upcoming, Placement or Record). Grouped: the name, then dates, Record and
// Placement; the heading already says Upcoming or the year. Detailed: name, dates, Event tier,
// Regulation, Record and Placement, tighter on wide screens.
defineProps<{
  tournaments: TournamentView[]
  listStyle: ListStyle
  wide: boolean
  searching: boolean
}>()

// Typed here: passing the generic core function straight to ListRows broke CI's typecheck.
const groupBy = (items: TournamentView[]) => groupTournaments(items)

// A Tournament created, changed or deleted on this device and not yet synced is marked, and one
// waiting to be deleted is struck through (DEV-204).
const { state } = useOutbox()
const marks = computed(() => tournamentMarks(state.value))
const rowClass = (item: TournamentView) => {
  const mark = marks.value.get(item.id)
  return [syncEdge(mark), mark?.status === 'deleting' ? 'line-through opacity-70' : '']
    .filter(Boolean)
    .join(' ')
}

const record = (tournament: TournamentView) =>
  tournament.rounds.length ? formatRecord(tournament.record.swiss) : ''
const placement = (tournament: TournamentView) =>
  tournament.placement ? ordinal(tournament.placement) : ''
const recordAndPlacement = (tournament: TournamentView) =>
  [record(tournament), placement(tournament)].filter(Boolean).join(' · ')
const hasTopCut = ({ record }: TournamentView) =>
  record.topCut.wins + record.topCut.losses + record.topCut.ties > 0
</script>

<template>
  <ListRows
    :items="tournaments"
    :list-style="listStyle"
    :wide="wide"
    :path="tournamentPath"
    :group-by="groupBy"
    :searching="searching"
    :row-class="rowClass"
    data-testid="tournaments-list"
  >
    <template #compact="{ item }">
      <span class="flex min-w-0 flex-col">
        <span class="truncate">{{ item.name }}</span>
        <SyncMark v-if="marks.get(item.id)" :mark="marks.get(item.id)!" />
      </span>
      <span class="text-muted-foreground shrink-0">{{
        item.upcoming ? 'Upcoming' : placement(item) || record(item)
      }}</span>
    </template>

    <template #grouped="{ item }">
      <span class="truncate font-medium">{{ item.name }}</span>
      <span class="text-muted-foreground flex justify-between gap-2 text-xs">
        <span>{{ formatDates(item.startDate, item.endDate) }}</span>
        <span class="shrink-0">{{ recordAndPlacement(item) }}</span>
      </span>
      <SyncMark v-if="marks.get(item.id)" :mark="marks.get(item.id)!" />
    </template>

    <template #detailed="{ item }">
      <span class="flex items-start justify-between" :class="wide ? 'gap-2' : 'gap-3'">
        <span class="min-w-0 font-semibold break-words">{{ item.name }}</span>
        <Badge v-if="item.upcoming" class="shrink-0">Upcoming</Badge>
      </span>
      <span
        class="text-muted-foreground flex flex-wrap gap-y-1"
        :class="wide ? 'gap-x-2 text-xs' : 'gap-x-3 text-sm'"
      >
        <span>{{ formatDates(item.startDate, item.endDate) }}</span>
        <span>{{ EVENT_TIER_LABELS[item.eventTier] }}</span>
        <span>{{ regulationLabel(item.regulation) }}</span>
      </span>
      <span
        v-if="item.rounds.length || item.placement"
        class="flex flex-wrap"
        :class="wide ? 'gap-x-2' : 'gap-x-3 text-sm'"
      >
        <span v-if="item.rounds.length" class="font-heading text-lg leading-tight font-bold">{{
          record(item)
        }}</span>
        <span v-if="hasTopCut(item)">Top cut {{ formatRecord(item.record.topCut) }}</span>
        <span v-if="item.placement" class="font-medium"
          >{{ ordinal(item.placement)
          }}<template v-if="item.playerCount"> of {{ item.playerCount }}</template></span
        >
      </span>
      <SyncMark v-if="marks.get(item.id)" :mark="marks.get(item.id)!" />
    </template>
  </ListRows>
</template>
