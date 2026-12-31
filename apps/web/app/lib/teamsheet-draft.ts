import type {
  TeamBody,
  TeamView,
  TournamentTeamsheetDraft,
  TournamentView,
} from '@myvgc/core/schema'
import type { CreatedTeam } from './api'
import type { SavedChange, WriteDraft } from './outbox'
import { addTeam, type BuildNames, linkTournamentTeam } from './outbox-writes'
import { tournamentPath } from './paths'

// An uploaded Teamsheet that differs from the Tournament's Team opens as a draft Team in the Team
// builder (ADR 49). The draft is carried from the Tournament's page to the builder's page, held
// in memory only: a reload loses it, and the builder sends the User back to the Tournament.

/** The drafts waiting to be reviewed, by the ID of the Tournament they were uploaded to. */
export type HeldDrafts = Readonly<Record<string, TournamentTeamsheetDraft>>

export function holdDraft(
  held: HeldDrafts,
  tournamentId: string,
  draft: TournamentTeamsheetDraft,
): HeldDrafts {
  return { ...held, [tournamentId]: draft }
}

export function dropDraft(held: HeldDrafts, tournamentId: string): HeldDrafts {
  return Object.fromEntries(Object.entries(held).filter(([id]) => id !== tournamentId))
}

/** What the builder's page does for a Tournament: show its draft, or go back to the Tournament. */
export function reviewOfDraft(
  held: HeldDrafts,
  tournamentId: string,
): { draft: TournamentTeamsheetDraft } | { redirectTo: string } {
  const draft = held[tournamentId]
  return draft ? { draft } : { redirectTo: tournamentPath(tournamentId) }
}

/**
 * Saves the reviewed draft as a new Team and links it to the Tournament, in place of the Team
 * snapshot it has. These are the same writes as building a Team and choosing it on the
 * Tournament's page: the link waits in the outbox for the create, so it works with no signal too
 * (ADR 17). The previous Team stays in the User's Teams and the Rounds are untouched. Gives the
 * new Team's ID. If the server refuses the Team, nothing is linked and the refusal is thrown for
 * the form to show.
 */
export async function saveTeamsheetDraft({
  save,
  tournament,
  body,
  names,
  onCreated,
}: {
  save: (draft: WriteDraft) => Promise<SavedChange>
  tournament: TournamentView
  body: TeamBody
  names: BuildNames
  /** Told the Team as the server made it, when it was sent at once. */
  onCreated?: (team: TeamView) => void
}): Promise<string> {
  const create = addTeam(body, names)
  const created = await save(create)
  // The server's Team, judged, in place of the one this device made.
  const team = created.sent
    ? (created.body as CreatedTeam).team
    : (create.subject.after as TeamView)
  if (created.sent) onCreated?.(team)
  await save(linkTournamentTeam(tournament, team))
  return create.subject.teamId!
}
