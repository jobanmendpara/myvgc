<script setup lang="ts">
import {
  type DashboardView,
  formatMoney,
  formatRecord,
  type TournamentView,
} from '@myvgc/core/schema'
import { useOnline } from '@vueuse/core'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query'
import { formatDates, isSmallSample, ordinal, percent, SMALL_SAMPLE } from '@/lib/format'
import { newTournamentPath, opponentPath, statisticsPath, tournamentPath } from '@/lib/paths'

useHead({ title: 'Dashboard · MyVGC' })

// From `xl`, a desktop layout: the Latest Tournament beside shortcuts, then a main column with a
// table of Tournaments and a rail at the right (MYVGC-967).
const { shown: desktop } = useSidebarLayout()

const { query, setFilters } = useFilterQuery()
const dashboard = useQuery({
  queryKey: computed(() => ['dashboard', query.value]),
  queryFn: () => $fetch<DashboardView>('/api/dashboard', { query: query.value }),
  placeholderData: keepPreviousData,
})
const filters = computed(() => dashboard.data.value?.filters)
const s = computed(() => dashboard.data.value?.summary)

// Online-only (ADR 17): offline, the last view loaded stays on screen, so say when it is from.
const online = useOnline()
const updatedAt = computed(() => {
  const at = dashboard.dataUpdatedAt.value
  return at ? new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''
})
// Pending with the signal cut: the query is paused, nothing is coming, and nothing was saved.
const { loading, waitingOffline } = useFirstLoad(dashboard)
// Whether the Latest Tournament card is likely to arrive, so its slot is held only then and a User
// without one sees nothing move. It is the same whatever the filters, so a Dashboard saved on this
// device says for sure; failing that, saved Tournaments that have started. With neither, no slot.
const queryClient = useQueryClient()
const expectsLatest = computed(() => {
  if (!loading.value) return false
  const saved = queryClient
    .getQueriesData<DashboardView>({ queryKey: ['dashboard'] })
    .find(([, data]) => data)?.[1]
  if (saved) return !!saved.latestTournament
  return !!queryClient.getQueryData<TournamentView[]>(['tournaments'])?.some((t) => !t.upcoming)
})
const refreshing = computed(() => dashboard.isFetching.value && !dashboard.isPending.value)
const refreshFailed = computed(() => dashboard.isError.value && !!dashboard.data.value)
// Said only when it matters: offline, updating, or changes on this device the numbers don't hold.
const { unsynced } = useOutbox()
const statusNote = computed(() => {
  const notes: string[] = []
  if (refreshing.value) notes.push('Updating…')
  else if (!online.value) notes.push(`Offline · saved numbers from ${updatedAt.value}`)
  if (unsynced.value > 0)
    notes.push(
      unsynced.value === 1
        ? '1 change on this device isn’t counted yet'
        : `${unsynced.value} changes on this device aren’t counted yet`,
    )
  return notes.join(' · ')
})

// The filters carry over, so Statistics opens on the same Rounds the numbers came from.
const route = useRoute()
const statisticsTo = computed(() => ({ path: statisticsPath, query: route.query }))

const roundsPlayed = computed(() =>
  s.value ? s.value.rounds.wins + s.value.rounds.losses + s.value.rounds.ties : 0,
)
const gamesPlayed = computed(() => (s.value?.games ? s.value.games.won + s.value.games.lost : 0))
const roundsNote = computed(() => (isSmallSample(roundsPlayed.value) ? ` · early read` : ''))
const tournamentCount = (n: number) => (n === 1 ? '1 Tournament' : `${n} Tournaments`)

const playedNothing = computed(
  () => s.value && s.value.tournamentsPlayed === 0 && s.value.entryFees.length === 0,
)
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="page-title">Dashboard</h1>

    <div :class="desktop ? 'grid grid-cols-2 gap-6 [&>:only-child]:col-span-2' : 'contents'">
      <LatestTournament
        v-if="dashboard.data.value?.latestTournament"
        :tournament="dashboard.data.value.latestTournament"
      />
      <LatestTournamentSkeleton v-else-if="expectsLatest" />
      <DashboardShortcuts
        v-if="desktop"
        class="grid-cols-2 only:grid-cols-4"
        :statistics-to="statisticsTo"
      />
    </div>

    <DashboardFilters :query="query" :applied="filters" @change="setFilters" />

    <DashboardSkeleton v-if="loading" :desktop="desktop" />
    <OfflineNothingSaved
      v-else-if="waitingOffline"
      description="The Dashboard needs a signal the first time. It will fill in when you're back online."
      data-testid="dashboard-offline"
    />
    <Alert
      v-else-if="dashboard.isError.value && !dashboard.data.value"
      variant="destructive"
      role="alert"
    >
      <AlertDescription class="flex flex-wrap items-center justify-between gap-2">
        <span>Couldn't load the dashboard. Check your connection and try again.</span>
        <Button variant="outline" size="sm" @click="dashboard.refetch()">Try again</Button>
      </AlertDescription>
    </Alert>

    <EmptyState v-else-if="playedNothing" data-testid="dashboard-empty" title="Nothing to show yet">
      <p class="text-muted-foreground text-sm">
        No Tournaments match these filters. Try another Regulation or Season, or
        <NuxtLink :to="newTournamentPath" class="text-foreground underline"
          >log a Tournament</NuxtLink
        >.
      </p>
    </EmptyState>

    <div v-else-if="s" class="flex flex-col gap-6" :aria-busy="refreshing">
      <p
        v-if="statusNote"
        class="text-foreground -mb-2 text-sm font-medium tabular-nums"
        role="status"
        data-testid="dashboard-freshness"
      >
        {{ statusNote }}
      </p>
      <Alert v-if="refreshFailed" role="status" data-testid="dashboard-refresh-failed">
        <AlertDescription class="flex flex-wrap items-center justify-between gap-2">
          <span>Showing saved numbers. Couldn't refresh them.</span>
          <Button variant="outline" size="sm" @click="dashboard.refetch()">Try again</Button>
        </AlertDescription>
      </Alert>

      <div
        class="transition-opacity"
        :class="[
          desktop
            ? 'grid grid-cols-[minmax(0,1fr)_22rem] items-start gap-6'
            : 'flex flex-col gap-6',
          { 'opacity-60': refreshing },
        ]"
      >
        <Alert v-if="s.includesPartialSeason" :class="{ 'col-span-2': desktop }">
          <AlertDescription
            >The 2026 Season only counts from Pokémon Champions' release on 8 April 2026, so its
            totals are partial.</AlertDescription
          >
        </Alert>

        <dl
          class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
          :class="{ 'col-span-2': desktop }"
          data-testid="dashboard-tiles"
        >
          <div class="data-box p-3">
            <dt class="text-muted-foreground text-sm font-bold">Tournaments</dt>
            <dd class="figure text-4xl">{{ s.tournamentsPlayed }}</dd>
          </div>
          <div class="data-box p-3">
            <dt class="text-muted-foreground text-sm font-bold">Round win rate</dt>
            <dd class="figure text-4xl" data-testid="round-win-rate">
              {{ percent(s.rounds.winRate) }}
            </dd>
            <dd class="text-muted-foreground text-xs tabular-nums">
              {{ formatRecord(s.rounds) }}{{ roundsNote }}
            </dd>
          </div>
          <div class="data-box p-3">
            <dt class="text-muted-foreground text-sm font-bold">Game win rate</dt>
            <dd class="figure text-4xl">
              {{ s.games ? percent(s.games.winRate) : '—' }}
            </dd>
            <dd class="text-muted-foreground text-xs tabular-nums">
              {{
                s.games
                  ? `${s.games.won}-${s.games.lost} in Games${isSmallSample(gamesPlayed) ? ` · early read` : ''}`
                  : 'No Game scores'
              }}
            </dd>
          </div>
          <div class="data-box p-3">
            <dt class="text-muted-foreground text-sm font-bold">Top cut rate</dt>
            <dd class="figure text-4xl">{{ percent(s.topCut.rate) }}</dd>
            <dd class="text-muted-foreground text-xs tabular-nums">
              {{ s.topCut.made }} of {{ tournamentCount(s.topCut.of)
              }}{{ s.topCut.of < SMALL_SAMPLE.tournaments ? ' · early read' : '' }}
            </dd>
          </div>
          <div class="data-box p-3">
            <dt class="text-muted-foreground text-sm font-bold">Championship Points</dt>
            <template v-if="s.championshipPoints.length === 1">
              <dd class="figure text-4xl">
                {{ s.championshipPoints[0]!.points }}
              </dd>
              <dd class="text-muted-foreground text-xs">
                {{ s.championshipPoints[0]!.season?.name ?? 'Before Champions' }}
              </dd>
            </template>
            <dd v-else-if="s.championshipPoints.length === 0" class="figure text-4xl">—</dd>
            <template v-else>
              <dd
                v-for="row in s.championshipPoints"
                :key="row.season?.id ?? 'none'"
                class="flex justify-between gap-2 text-sm tabular-nums"
              >
                <span class="text-muted-foreground">{{
                  row.season?.name ?? 'Before Champions'
                }}</span>
                <span class="font-semibold">{{ row.points }}</span>
              </dd>
            </template>
          </div>
          <div class="data-box p-3">
            <dt class="text-muted-foreground text-sm font-bold">Entry fees</dt>
            <dd v-if="s.entryFees.length === 0" class="figure text-4xl">—</dd>
            <dd
              v-for="fee in s.entryFees"
              :key="fee.currency"
              :class="s.entryFees.length === 1 ? 'figure text-4xl' : 'text-sm font-semibold'"
              class="tabular-nums"
            >
              {{ formatMoney(fee) }}
            </dd>
          </div>
        </dl>

        <div :class="desktop ? 'flex min-w-0 flex-col gap-6' : 'contents'">
          <DashboardTournaments v-if="desktop && filters" :filters="filters" />
          <div class="grid items-start gap-6 lg:grid-cols-2">
            <section
              aria-labelledby="splits-title"
              class="data-box flex flex-col gap-4 overflow-hidden px-4 pb-4"
            >
              <div class="data-band -mx-4 flex items-center justify-between gap-3 px-4 py-2">
                <h2 id="splits-title" class="text-lg">Win rate by Round</h2>
                <NuxtLink
                  :to="statisticsTo"
                  class="text-muted-foreground -my-1 py-1 text-xs underline"
                >
                  Statistics
                </NuxtLink>
              </div>
              <WinRateMeter label="Swiss" :rate="s.byPhase.swiss" />
              <WinRateMeter label="Top cut" :rate="s.byPhase.topCut" />
              <WinRateMeter label="Best of 1" :rate="s.byBestOf[1]" />
              <WinRateMeter label="Best of 3" :rate="s.byBestOf[3]" />
            </section>

            <section
              v-if="s.byTeam.length"
              aria-labelledby="teams-title"
              class="data-box flex flex-col gap-4 overflow-hidden px-4 pb-4"
            >
              <div class="data-band -mx-4 flex items-center justify-between gap-3 px-4 py-2">
                <h2 id="teams-title" class="text-lg">By Team</h2>
                <NuxtLink
                  :to="statisticsTo"
                  class="text-muted-foreground -my-1 py-1 text-xs underline"
                >
                  Statistics
                </NuxtLink>
              </div>
              <WinRateMeter
                v-for="team in s.byTeam"
                :key="team.teamId ?? team.name"
                :label="`${team.name} (${tournamentCount(team.tournaments)})`"
                :rate="team"
              />
            </section>
          </div>
        </div>

        <div :class="desktop ? 'flex flex-col gap-6' : 'grid gap-6 sm:grid-cols-2'">
          <section
            v-if="s.opponents.length"
            aria-labelledby="opponents-title"
            class="data-box overflow-hidden"
            :class="{ 'self-start': !desktop }"
          >
            <h2 id="opponents-title" class="data-band px-2.5 py-2 text-lg">
              Most-played Opponents
            </h2>
            <table class="data-table text-sm">
              <thead class="text-muted-foreground text-xs">
                <tr>
                  <th scope="col" class="py-1 text-left font-medium">Opponent</th>
                  <th scope="col" class="py-1 text-right font-medium">Head-to-head</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                <tr v-for="o in s.opponents" :key="o.id">
                  <td class="py-0">
                    <NuxtLink :to="opponentPath(o.id)" class="block py-3 hover:underline">{{
                      o.displayName
                    }}</NuxtLink>
                  </td>
                  <td class="figure py-2 text-right text-lg">{{ formatRecord(o) }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section
            v-if="s.bestPlacements.length"
            aria-labelledby="placements-title"
            class="data-box overflow-hidden"
            :class="{ 'self-start': !desktop }"
          >
            <h2 id="placements-title" class="data-band px-2.5 py-2 text-lg">Best Placements</h2>
            <ol class="divide-y px-2.5 text-sm">
              <li
                v-for="p in s.bestPlacements"
                :key="p.tournamentId"
                class="flex items-baseline justify-between gap-3 py-2"
              >
                <span class="min-w-0">
                  <NuxtLink
                    :to="tournamentPath(p.tournamentId)"
                    class="break-words hover:underline"
                    >{{ p.name }}</NuxtLink
                  >
                  <span class="text-muted-foreground block text-xs">{{
                    formatDates(p.startDate)
                  }}</span>
                </span>
                <span class="figure shrink-0 text-lg"
                  >{{ ordinal(p.placement)
                  }}<span v-if="p.playerCount" class="text-muted-foreground font-normal">
                    of {{ p.playerCount }}</span
                  ></span
                >
              </li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>
