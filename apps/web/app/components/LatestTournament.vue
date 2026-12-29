<script setup lang="ts">
import {
  EVENT_TIER_LABELS,
  formatRecord,
  type LatestTournament,
  type Tally,
} from '@myvgc/core/schema'
import { formatDates, ordinal, roundLabel, roundOutcome } from '@/lib/format'
import { opponentPath, tournamentPath } from '@/lib/paths'

// How the User's latest Tournament is going, whatever the filters below say. Read-only.
const props = defineProps<{ tournament: LatestTournament }>()

const played = (t: Tally) => t.wins + t.losses + t.ties
const last = computed(() => props.tournament.lastRound)
</script>

<template>
  <section
    aria-labelledby="latest-title"
    class="bg-card flex flex-col gap-2 rounded-lg border p-4"
    data-testid="latest-tournament"
  >
    <div
      class="bg-secondary -mx-4 -mt-4 flex items-baseline justify-between gap-3 rounded-t-[2px] border-b px-4 py-2"
    >
      <h2 id="latest-title" class="text-muted-foreground text-sm">Latest Tournament</h2>
      <span class="text-muted-foreground text-xs">
        {{ formatDates(tournament.startDate) }} · {{ EVENT_TIER_LABELS[tournament.eventTier] }}
      </span>
    </div>

    <NuxtLink
      :to="tournamentPath(tournament.id)"
      class="block text-lg font-semibold break-words hover:underline"
    >
      {{ tournament.name }}
    </NuxtLink>

    <p class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm tabular-nums">
      <span class="font-heading text-4xl leading-none font-bold" data-testid="latest-record">
        {{ formatRecord(tournament.record.swiss) }}
      </span>
      <span v-if="played(tournament.record.topCut)" class="text-muted-foreground">
        Top cut {{ formatRecord(tournament.record.topCut) }}
      </span>
      <span v-if="tournament.placement" class="font-semibold">
        {{ ordinal(tournament.placement) }}
      </span>
      <span v-if="tournament.dropped" class="text-muted-foreground">Dropped</span>
    </p>

    <p v-if="last" class="text-sm" data-testid="latest-last-round">
      <span class="text-muted-foreground">Last: {{ roundLabel(last) }}, </span>
      <span class="font-medium">{{ last.bye ? 'Bye' : roundOutcome(last) }}</span>
      <template v-if="last.opponent">
        <span class="text-muted-foreground"> against </span>
        <NuxtLink :to="opponentPath(last.opponent.id)" class="hover:underline">{{
          last.opponent.displayName
        }}</NuxtLink>
      </template>
    </p>
    <p v-else class="text-muted-foreground text-sm">No Rounds yet</p>
  </section>
</template>
