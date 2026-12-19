<script setup lang="ts">
import { tournamentPath } from '@/lib/paths'

// Where a Teamsheet uploaded to a Tournament that differs from its Team opens, as a draft Team to
// review in the Team builder (ADR 49). The draft is carried here from the Tournament's page, so a
// reload, which loses it, sends the User back to the Tournament.
// A fresh page per Tournament, so a draft is never shown on another one.
definePageMeta({ key: (route) => route.fullPath })
useHead({ title: 'Review the uploaded Teamsheet · MyVGC' })
const route = useRoute()
const id = computed(() => String(route.params.id))
const { tournament } = useTournament(id)
const { review, drop } = useTeamsheetDraft(id)

if ('redirectTo' in review.value) navigateTo(review.value.redirectTo, { replace: true })
// Once the User has left, by saving or not, the draft is gone: going back to it opens nothing.
onUnmounted(drop)

const draft = computed(() => ('draft' in review.value ? review.value.draft : undefined))
const save = useSaveTeamsheetDraft(tournament)
</script>

<template>
  <TeamBuilderPage>
    <template v-if="draft && tournament">
      <div>
        <h1 class="text-2xl font-semibold">Review the uploaded Teamsheet</h1>
        <p class="text-muted-foreground text-sm">
          Read from the file you uploaded to {{ tournament.name }}. The file isn't kept.
        </p>
      </div>

      <Alert data-testid="teamsheet-draft-notice">
        <AlertTitle class="line-clamp-none font-semibold">
          {{
            tournament.team
              ? 'Saving this replaces the Team on this Tournament'
              : 'Saving this gives this Tournament a Team'
          }}
        </AlertTitle>
        <AlertDescription>
          <ul class="list-disc pl-5">
            <li>
              Saving creates a new Team and links it to this Tournament<template
                v-if="tournament.team"
                >, replacing its Team snapshot. {{ tournament.team.name }} stays in your Teams and
                your Rounds are unchanged</template
              >.
            </li>
            <li>A Teamsheet has no nicknames or gender, so none were read.</li>
            <li>Cancel returns to the Tournament and changes nothing.</li>
          </ul>
        </AlertDescription>
      </Alert>

      <TeamBuilder
        :read="draft"
        :save="save"
        save-label="Save and link to Tournament"
        :saved-to="tournamentPath(tournament.id)"
        :cancel-to="tournamentPath(tournament.id)"
      />
    </template>
    <p v-else-if="draft" class="text-muted-foreground">Loading…</p>
  </TeamBuilderPage>
</template>
