<script setup lang="ts">
import { newTeamPath, teamsPath } from '@/lib/paths'
import type { TeamView } from '@myvgc/core/schema'
import { searchTeams } from '@myvgc/core/search'
import { useQuery } from '@tanstack/vue-query'
import { teamRows } from '@/lib/outbox-view'

definePageMeta({ listDetail: true })
useHead({ title: 'Your Teams · MyVGC' })

const teams = useQuery({ queryKey: ['teams'], queryFn: () => $fetch<TeamView[]>('/api/teams') })
// Kept on the phone first, so a Team can be built, changed or deleted with no signal too (ADR 17).
// One deleted on this device stays in the list, struck through, until the server has it.
const outbox = useOutbox()
const shown = computed(() =>
  teams.data.value ? teamRows(teams.data.value, outbox.state.value) : undefined,
)
const { query, pokemon, searching, results, noMatches } = useListSearch(
  'teams',
  () => shown.value,
  searchTeams,
)
</script>

<template>
  <ListDetail :base="teamsPath" label="Teams" placeholder="Select a Team">
    <template #list="{ wide }">
      <ListColumn
        v-model:query="query"
        v-model:pokemon="pokemon"
        list="teams"
        title="Your Teams"
        noun="Teams"
        search-placeholder="Find by name or Pokémon"
        :wide="wide"
        :pending="teams.isPending.value"
        :paused="teams.fetchStatus.value === 'paused'"
        :load-failed="teams.isError.value && !teams.data.value"
        :empty="teams.data.value?.length === 0"
        :no-matches="noMatches"
      >
        <template #actions>
          <Button v-if="teams.data.value?.length" as-child :size="wide ? 'sm' : 'default'">
            <NuxtLink :to="newTeamPath">New</NuxtLink>
          </Button>
        </template>

        <template #empty>
          <EmptyState
            data-testid="teams-empty"
            title="No Teams yet"
            description="Import a Team from Showdown or build one here."
          >
            <Button as-child size="lg" class="w-full sm:w-auto">
              <NuxtLink :to="newTeamPath">Add your first Team</NuxtLink>
            </Button>
          </EmptyState>
        </template>

        <template #default="{ listStyle }">
          <TeamRows :teams="results" :list-style="listStyle" :wide="wide" :searching="searching" />
        </template>
      </ListColumn>
    </template>
    <NuxtPage />
  </ListDetail>
</template>
