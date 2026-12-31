<script setup lang="ts">
import { newTournamentPath, tournamentsPath } from '@/lib/paths'
import type { TournamentView } from '@myvgc/core/schema'
import { searchTournaments } from '@myvgc/core/search'
import { useQuery } from '@tanstack/vue-query'
import { tournamentRows } from '@/lib/outbox-view'

definePageMeta({ listDetail: true })
useHead({ title: 'Your Tournaments · MyVGC' })

const tournaments = useQuery({
  queryKey: ['tournaments'],
  queryFn: () => $fetch<TournamentView[]>('/api/tournaments'),
})
// With the Tournaments a delete on this device still shows, and new ones the server refused.
const { state } = useOutbox()
const shown = computed(() =>
  tournaments.data.value ? tournamentRows(tournaments.data.value, state.value) : undefined,
)
const { query, pokemon, searching, results, noMatches } = useListSearch(
  'tournaments',
  () => shown.value,
  searchTournaments,
)
</script>

<template>
  <ListDetail :base="tournamentsPath" label="Tournaments" placeholder="Select a Tournament">
    <template #list="{ wide }">
      <ListColumn
        v-model:query="query"
        v-model:pokemon="pokemon"
        list="tournaments"
        title="Your Tournaments"
        noun="Tournaments"
        search-placeholder="Find by name, Organizer or location"
        :wide="wide"
        :pending="tournaments.isPending.value"
        :paused="tournaments.fetchStatus.value === 'paused'"
        :load-failed="tournaments.isError.value && !tournaments.data.value"
        :empty="shown?.length === 0"
        :no-matches="noMatches"
      >
        <template #actions>
          <Button v-if="shown?.length" as-child :size="wide ? 'sm' : 'default'">
            <NuxtLink :to="newTournamentPath">New</NuxtLink>
          </Button>
        </template>

        <template #empty>
          <EmptyState
            data-testid="tournaments-empty"
            title="No Tournaments yet"
            description="Log an event you went to, or one you've signed up for."
          >
            <Button as-child size="lg" class="w-full sm:w-auto">
              <NuxtLink :to="newTournamentPath">Log your first Tournament</NuxtLink>
            </Button>
          </EmptyState>
        </template>

        <template #default="{ listStyle }">
          <TournamentRows
            :tournaments="results"
            :list-style="listStyle"
            :wide="wide"
            :searching="searching"
          />
        </template>
      </ListColumn>
    </template>
    <NuxtPage />
  </ListDetail>
</template>
