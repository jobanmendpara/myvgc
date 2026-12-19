import type { TournamentTeamsheetDraft } from '@myvgc/core/schema'
import { dropDraft, type HeldDrafts, holdDraft, reviewOfDraft } from '@/lib/teamsheet-draft'

/**
 * The draft Team read from a Teamsheet uploaded to a Tournament, carried from that Tournament's
 * page to the Team builder's page (ADR 49). It is held in memory under the Tournament's ID, so
 * a reload loses it, and the builder's page then sends the User back to the Tournament.
 */
export function useTeamsheetDraft(tournamentId: Ref<string>) {
  const held = useState<HeldDrafts>('teamsheet-drafts', () => ({}))
  return {
    /** What the builder's page shows: the held draft, or where to go instead. */
    review: computed(() => reviewOfDraft(held.value, tournamentId.value)),
    hold: (draft: TournamentTeamsheetDraft) =>
      (held.value = holdDraft(held.value, tournamentId.value, draft)),
    drop: () => (held.value = dropDraft(held.value, tournamentId.value)),
  }
}
