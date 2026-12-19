<script setup lang="ts">
import { CheckIcon, CircleAlertIcon, DownloadIcon, LoaderCircleIcon, UploadIcon } from '@lucide/vue'
import type { TournamentView } from '@myvgc/core/schema'
import { useMutation } from '@tanstack/vue-query'
import { useOnline } from '@vueuse/core'
import { TEAM_FILE_TYPES } from '@/composables/useTeamReader'
import { tournamentTeamsheetPath } from '@/lib/paths'
import {
  failedUpload,
  teamsheetCard,
  uploadTeamsheet,
  type UploadOutcome,
} from '@/lib/teamsheet-upload'

// The Teamsheet for a Tournament (ADR 49): download it for the Tournament's Team, or upload one to
// check it against that Team. A sheet that matches changes nothing. One that differs opens as a
// draft Team in the Team builder to review, and the file is never kept. Reading and making a PDF
// need the API, so this is online only (ADR 17), and waits for a Tournament created on this phone
// to reach the server first (DEV-204).
const props = defineProps<{
  tournament: TournamentView
  /** The server doesn't have the Tournament yet. */
  unsynced?: boolean
}>()

const online = useOnline()
const fileInput = ref<HTMLInputElement | null>(null)
const id = computed(() => props.tournament.id)
const { hold } = useTeamsheetDraft(id)

const outcome = ref<UploadOutcome | null>(null)
const upload = useMutation({
  mutationFn: (file: File) => uploadTeamsheet(props.tournament.id, file),
  networkMode: 'always',
  onMutate: () => (outcome.value = null),
  onSuccess: async (view) => {
    if (view.result === 'same') {
      outcome.value = { kind: 'same' }
      return
    }
    hold(view.draft)
    await navigateTo(tournamentTeamsheetPath(props.tournament.id))
  },
  onError: (error) => (outcome.value = failedUpload(error)),
  onSettled: () => {
    // So choosing the same file again reads it again.
    if (fileInput.value) fileInput.value.value = ''
  },
})

const card = computed(() =>
  teamsheetCard({
    online: online.value,
    unsynced: Boolean(props.unsynced),
    hasTeam: Boolean(props.tournament.team),
    reading: upload.isPending.value,
    outcome: outcome.value,
  }),
)

function chooseFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (file) upload.mutate(file)
}
</script>

<template>
  <section
    aria-labelledby="teamsheet-title"
    class="flex flex-col gap-3"
    data-testid="tournament-teamsheet"
  >
    <h2 id="teamsheet-title" class="font-semibold">Teamsheet</h2>

    <div class="flex flex-col gap-3 rounded-lg border p-4">
      <p class="text-muted-foreground max-w-prose text-sm">{{ card.intro }}</p>

      <input
        ref="fileInput"
        type="file"
        :accept="TEAM_FILE_TYPES"
        class="sr-only"
        tabindex="-1"
        aria-hidden="true"
        data-testid="teamsheet-upload"
        @change="chooseFile"
      />
      <!-- A column of 44px buttons on a phone, so each is easy to hit with a thumb. -->
      <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button
          variant="outline"
          size="sm"
          class="max-sm:h-11"
          :disabled="!card.canUpload"
          data-testid="upload-teamsheet"
          @click="fileInput?.click()"
        >
          <LoaderCircleIcon
            v-if="upload.isPending.value"
            class="animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          <UploadIcon v-else aria-hidden="true" />
          {{ card.uploadLabel }}
        </Button>
        <TeamsheetExport
          v-if="tournament.team"
          :url="`/api/tournaments/${tournament.id}/team/teamsheet`"
          :team-name="tournament.team.name"
          :legality="tournament.team.legality"
          :season-date="tournament.startDate"
          button-label="Download Teamsheet"
          compact
          :disabled="!card.canDownload"
        />
        <Button
          v-else
          variant="outline"
          size="sm"
          class="max-sm:h-11"
          disabled
          data-testid="export-teamsheet"
        >
          <DownloadIcon aria-hidden="true" />
          Download Teamsheet
        </Button>
      </div>

      <p v-if="card.hint" class="text-muted-foreground text-sm" role="status">{{ card.hint }}</p>

      <!-- Always in the page, so a screen reader announces what lands in it; the negative margin takes
           back the card's gap while it is empty. -->
      <div aria-live="polite" class="empty:-mt-3">
        <p
          v-if="card.result?.kind === 'reading'"
          class="text-muted-foreground border-t pt-3 text-sm"
        >
          {{ card.result.text }}
        </p>
        <p
          v-else-if="card.result?.kind === 'same'"
          class="flex items-start gap-2 border-t pt-3 text-sm"
          data-testid="teamsheet-matches"
        >
          <CheckIcon class="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{{ card.result.text }}</span>
        </p>
        <p
          v-else-if="card.result?.kind === 'failed'"
          class="text-destructive flex items-start gap-2 border-t pt-3 text-sm"
          role="alert"
          data-testid="teamsheet-failure"
        >
          <CircleAlertIcon class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{{ card.result.text }}</span>
        </p>
      </div>
    </div>
  </section>
</template>
