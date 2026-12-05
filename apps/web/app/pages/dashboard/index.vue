<script setup lang="ts">
import { type DashboardView, formatMoney, formatRecord } from '@myvgc/core/schema'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { formatDates, ordinal, percent } from '@/lib/format'
import { opponentPath, tournamentPath } from '@/lib/paths'

useHead({ title: 'Dashboard · MyVGC' })

const { query, setFilters } = useFilterQuery()
const dashboard = useQuery({
  queryKey: computed(() => ['dashboard', query.value]),
  queryFn: () => $fetch<DashboardView>('/api/dashboard', { query: query.value }),
  placeholderData: keepPreviousData,
})
const filters = computed(() => dashboard.data.value?.filters)
const s = computed(() => dashboard.data.value?.summary)

const playedNothing = computed(
  () => s.value && s.value.tournamentsPlayed === 0 && s.value.entryFees.length === 0,
)
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-2xl font-semibold">Dashboard</h1>

    <DashboardFilters :query="query" :applied="filters" @change="setFilters" />

    <div
      v-if="dashboard.isPending.value"
      class="flex flex-col gap-6"
      role="status"
      aria-label="Loading the dashboard"
    >
      <div class="bg-muted h-44 animate-pulse rounded-lg" />
      <div class="grid gap-6 lg:grid-cols-2">
        <div class="bg-muted h-56 animate-pulse rounded-lg" />
        <div class="bg-muted h-56 animate-pulse rounded-lg" />
      </div>
    </div>
    <Alert
      v-else-if="dashboard.isError.value && !dashboard.data.value"
      variant="destructive"
      role="alert"
    >
      <AlertDescription
        >Couldn't load the dashboard. Check your connection and try again.</AlertDescription
      >
    </Alert>

    <Card v-else-if="playedNothing" data-testid="dashboard-empty">
      <CardHeader>
        <CardTitle>Nothing to show yet</CardTitle>
        <CardDescription>
          No Tournaments match these filters. Try another Regulation or Season, or
          <NuxtLink to="/tournaments/new" class="text-primary underline">log a Tournament</NuxtLink
          >.
        </CardDescription>
      </CardHeader>
    </Card>

    <template v-else-if="s">
      <Alert v-if="s.includesPartialSeason">
        <AlertDescription
          >The 2026 Season only counts from Pokémon Champions' release on 8 April 2026, so its
          totals are partial.</AlertDescription
        >
      </Alert>

      <!-- The scoreboard: the season's result first, then the figures that explain it. Cells
           share one frame and are cut by hairlines (the grid's gap shows the border colour). -->
      <dl
        class="bg-border grid grid-cols-2 gap-px overflow-hidden rounded-lg border lg:grid-cols-6"
        data-testid="dashboard-tiles"
      >
        <div class="bg-card col-span-2 flex flex-col justify-between gap-4 p-4 sm:p-5">
          <dt class="text-muted-foreground text-sm font-medium">Round win rate</dt>
          <div class="flex flex-col gap-3">
            <dd class="flex flex-wrap items-end gap-x-5 gap-y-1">
              <span
                class="text-6xl leading-none font-bold tracking-tight tabular-nums"
                data-testid="round-win-rate"
                >{{ percent(s.rounds.winRate) }}</span
              >
              <span class="text-muted-foreground pb-1 text-sm tabular-nums">
                <span class="text-foreground text-lg font-semibold">{{
                  formatRecord(s.rounds)
                }}</span>
                wins-losses-ties
              </span>
            </dd>
            <dd><RecordBar v-bind="s.rounds" label="Rounds" /></dd>
          </div>
        </div>

        <div class="bg-card flex flex-col gap-5 p-4">
          <dt class="text-muted-foreground text-sm font-medium">Game win rate</dt>
          <div>
            <dd class="text-3xl font-bold tracking-tight tabular-nums">
              {{ s.games ? percent(s.games.winRate) : '—' }}
            </dd>
            <dd class="text-muted-foreground mt-1 text-xs tabular-nums">
              {{ s.games ? `${s.games.won}-${s.games.lost} in Games` : 'No Game scores' }}
            </dd>
          </div>
        </div>

        <div class="bg-card flex flex-col gap-5 p-4">
          <dt class="text-muted-foreground text-sm font-medium">Top cut rate</dt>
          <div>
            <dd class="text-3xl font-bold tracking-tight tabular-nums">
              {{ percent(s.topCut.rate) }}
            </dd>
            <dd class="text-muted-foreground mt-1 text-xs tabular-nums">
              {{ s.topCut.made }} of {{ s.topCut.of }} Tournaments
            </dd>
          </div>
        </div>

        <div class="bg-card flex flex-col gap-5 p-4">
          <dt class="text-muted-foreground text-sm font-medium">Championship Points</dt>
          <div>
            <template v-if="s.championshipPoints.length === 1">
              <dd class="text-3xl font-bold tracking-tight tabular-nums">
                {{ s.championshipPoints[0]!.points }}
              </dd>
              <dd class="text-muted-foreground mt-1 text-xs">
                {{ s.championshipPoints[0]!.season?.name ?? 'Before Champions' }}
              </dd>
            </template>
            <dd v-else-if="s.championshipPoints.length === 0" class="text-3xl font-bold">—</dd>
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
        </div>

        <div class="bg-card flex flex-col gap-5 p-4">
          <dt class="text-muted-foreground text-sm font-medium">Tournaments</dt>
          <dd class="text-3xl font-bold tracking-tight tabular-nums">{{ s.tournamentsPlayed }}</dd>
        </div>

        <div
          class="bg-card col-span-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-2.5 lg:col-span-6"
        >
          <dt class="text-muted-foreground text-sm font-medium">Entry fees</dt>
          <dd v-if="s.entryFees.length === 0" class="text-muted-foreground text-sm">—</dd>
          <div v-else class="flex flex-wrap gap-x-5">
            <dd
              v-for="fee in s.entryFees"
              :key="fee.currency"
              class="text-sm font-semibold tabular-nums"
            >
              {{ formatMoney(fee) }}
            </dd>
          </div>
        </div>
      </dl>

      <div class="grid items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="splits-title" class="rounded-lg border">
          <h2 id="splits-title" class="border-b px-4 py-3 text-sm font-semibold">
            Win rate by Round
          </h2>
          <div class="flex flex-col gap-4 p-4">
            <WinRateMeter label="Swiss" :rate="s.byPhase.swiss" />
            <WinRateMeter label="Top cut" :rate="s.byPhase.topCut" />
            <WinRateMeter label="Best of 1" :rate="s.byBestOf[1]" />
            <WinRateMeter label="Best of 3" :rate="s.byBestOf[3]" />
          </div>
        </section>

        <section v-if="s.byTeam.length" aria-labelledby="teams-title" class="rounded-lg border">
          <h2 id="teams-title" class="border-b px-4 py-3 text-sm font-semibold">By Team</h2>
          <div class="flex flex-col gap-4 p-4">
            <WinRateMeter
              v-for="team in s.byTeam"
              :key="team.teamId ?? team.name"
              :label="team.name"
              :detail="team.tournaments === 1 ? '1 Tournament' : `${team.tournaments} Tournaments`"
              :rate="team"
            />
          </div>
        </section>
      </div>

      <div class="grid items-start gap-6 lg:grid-cols-2">
        <section
          v-if="s.bestPlacements.length"
          aria-labelledby="placements-title"
          class="rounded-lg border"
        >
          <h2 id="placements-title" class="border-b px-4 py-3 text-sm font-semibold">
            Best Placements
          </h2>
          <ol class="divide-y">
            <li
              v-for="p in s.bestPlacements"
              :key="p.tournamentId"
              class="flex items-center gap-3 px-4 py-2.5"
            >
              <span
                class="w-14 shrink-0 rounded-md py-1 text-center text-base font-bold tabular-nums"
                :class="
                  p.placement <= 3
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-foreground'
                "
                >{{ ordinal(p.placement) }}</span
              >
              <span class="min-w-0 flex-1 text-sm">
                <NuxtLink
                  :to="tournamentPath(p.tournamentId)"
                  class="font-medium break-words hover:underline"
                  >{{ p.name }}</NuxtLink
                >
                <span class="text-muted-foreground block text-xs">{{
                  formatDates(p.startDate)
                }}</span>
              </span>
              <span v-if="p.playerCount" class="text-muted-foreground shrink-0 text-xs tabular-nums"
                >of {{ p.playerCount }}</span
              >
            </li>
          </ol>
        </section>

        <section
          v-if="s.opponents.length"
          aria-labelledby="opponents-title"
          class="rounded-lg border"
          :class="{ 'lg:col-span-2': !s.bestPlacements.length }"
        >
          <h2 id="opponents-title" class="border-b px-4 py-3 text-sm font-semibold">
            Most-played Opponents
          </h2>
          <table class="w-full text-sm">
            <thead class="text-muted-foreground text-xs">
              <tr>
                <th scope="col" class="px-4 py-2 text-left font-medium">Opponent</th>
                <th scope="col" class="px-4 py-2 text-right font-medium">Head-to-head</th>
              </tr>
            </thead>
            <tbody class="divide-y border-t">
              <tr v-for="o in s.opponents" :key="o.id">
                <td class="px-4 py-2.5 font-medium">
                  <NuxtLink :to="opponentPath(o.id)" class="hover:underline">{{
                    o.displayName
                  }}</NuxtLink>
                </td>
                <td class="px-4 py-2.5">
                  <div class="ml-auto flex w-32 flex-col items-end gap-1.5">
                    <span class="tabular-nums">{{ formatRecord(o) }}</span>
                    <RecordBar
                      v-bind="{ wins: o.wins, losses: o.losses, ties: o.ties }"
                      :label="o.displayName"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </template>
  </div>
</template>
