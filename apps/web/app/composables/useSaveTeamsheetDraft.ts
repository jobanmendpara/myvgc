import type { TeamBody, TournamentView } from '@myvgc/core/schema'
import { useQueryClient } from '@tanstack/vue-query'
import { saveTeamsheetDraft } from '@/lib/teamsheet-draft'

/**
 * How the Team builder saves the draft of an uploaded Teamsheet (ADR 49): a new Team, linked to
 * the Tournament in place of its Team snapshot. Kept on the phone first, as any Team save is
 * (ADR 17). Gives the new Team's ID.
 */
export function useSaveTeamsheetDraft(tournament: Ref<TournamentView | undefined>) {
  const outbox = useOutbox()
  const names = useChampionsNames()
  const queryClient = useQueryClient()
  return (body: TeamBody) =>
    saveTeamsheetDraft({
      save: outbox.save,
      tournament: tournament.value!,
      body,
      names: names.data.value,
      onCreated: (team) => queryClient.setQueryData(['team', team.id], team),
    })
}
