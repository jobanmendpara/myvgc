import type {
  TeamBody,
  TeamView,
  TournamentTeamsheetDraft,
  TournamentView,
} from '@myvgc/core/schema'
import { describe, expect, it } from 'vitest'
import { applyPending } from '../app/lib/outbox-apply'
import { RejectedChange, type SavedChange, type WriteDraft } from '../app/lib/outbox'
import { nextWrite, OUTBOX_FORMAT, type OutboxWrite } from '../app/lib/outbox-rules'
import { tournamentTeamsheetPath } from '../app/lib/paths'
import { dropDraft, holdDraft, reviewOfDraft, saveTeamsheetDraft } from '../app/lib/teamsheet-draft'

// A Teamsheet that differs from the Tournament's Team opens as a draft in the Team builder, carried
// there from the Tournament's page; saving it makes a Team and links it (ADR 49).

const NO_POINTS = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
const NAMES = {
  species: { incineroar: 'Incineroar' },
  moves: { fakeout: 'Fake Out' },
  items: {},
  abilities: { intimidate: 'Intimidate' },
}
const BODY: TeamBody = {
  name: 'Portland Regional Team',
  regulation: 'M-C',
  notes: '',
  replicaTeamId: '',
  pokemon: [
    {
      species: 'incineroar',
      ability: 'intimidate',
      nature: 'careful',
      moves: ['fakeout'],
      statPoints: NO_POINTS,
    },
  ],
}
const OLD_TEAM = {
  teamId: '00000000-0000-4000-8000-0000000000cc',
  name: 'Old Team',
  regulation: 'M-C',
  pokemon: [],
  legality: { regulation: 'M-C', status: 'legal', problems: [] },
  snapshotAt: '2026-10-01T09:00:00.000Z',
}
const TOURNAMENT = {
  id: '00000000-0000-4000-8000-0000000000aa',
  name: 'Portland Regional',
  regulation: 'M-C',
  startDate: '2026-10-01',
  rounds: [],
  warnings: [],
  team: OLD_TEAM,
} as unknown as TournamentView

const DRAFT: TournamentTeamsheetDraft = {
  name: 'Portland Regional Team',
  replicaTeamId: '9TCG84KWXK',
  regulation: 'M-C',
  pokemon: [],
  flags: [],
}

describe('carrying a draft from the Tournament page to the Team builder', () => {
  it('opens the draft that was held for that Tournament', () => {
    const held = holdDraft({}, TOURNAMENT.id, DRAFT)

    expect(reviewOfDraft(held, TOURNAMENT.id)).toEqual({ draft: DRAFT })
  })

  it('keeps the drafts of two Tournaments apart', () => {
    const other = { ...DRAFT, name: 'Other' }
    const held = holdDraft(holdDraft({}, 't1', DRAFT), 't2', other)

    expect(reviewOfDraft(held, 't2')).toEqual({ draft: other })
    expect(reviewOfDraft(held, 't1')).toEqual({ draft: DRAFT })
  })

  it('sends the User back to the Tournament when the page opens with no draft, as after a reload', () => {
    expect(reviewOfDraft({}, TOURNAMENT.id)).toEqual({
      redirectTo: `/tournaments/${TOURNAMENT.id}`,
    })
  })

  it('has no draft once it is dropped', () => {
    const held = dropDraft(holdDraft({}, 't1', DRAFT), 't1')

    expect(reviewOfDraft(held, 't1')).toEqual({ redirectTo: '/tournaments/t1' })
  })

  it("has the draft's page under its Tournament", () => {
    expect(tournamentTeamsheetPath('t1')).toBe('/tournaments/t1/teamsheet')
  })
})

describe('saving the draft', () => {
  let order = 0
  /** A fake outbox save that records what was queued, in order, and keeps it unsent. */
  function recorder(answer: (draft: WriteDraft) => SavedChange | Error = () => ({ sent: false })) {
    const queued: WriteDraft[] = []
    return {
      queued,
      save: async (draft: WriteDraft) => {
        queued.push(draft)
        const result = answer(draft)
        if (result instanceof Error) throw result
        return result
      },
    }
  }
  const kept = (draft: WriteDraft): OutboxWrite => ({
    ...draft,
    userId: 'u1',
    format: OUTBOX_FORMAT,
    order: ++order,
    createdAt: '2026-11-24T10:00:00.000Z',
    state: { status: 'pending', attempts: 0 },
  })

  it('queues the Team create, then the link to the Tournament, and gives the new Team id', async () => {
    const { queued, save } = recorder()

    const teamId = await saveTeamsheetDraft({
      save,
      tournament: TOURNAMENT,
      body: BODY,
      names: NAMES,
    })

    expect(queued.map((w) => w.kind)).toEqual(['add-team', 'link-tournament-team'])
    expect(queued[0]!.subject.teamId).toBe(teamId)
    expect(queued[1]!.request).toEqual({
      method: 'PUT',
      url: `/api/tournaments/${TOURNAMENT.id}/team`,
      body: { teamId },
    })
  })

  it('has the link wait for the create to be sent', async () => {
    const { queued, save } = recorder()
    await saveTeamsheetDraft({ save, tournament: TOURNAMENT, body: BODY, names: NAMES })
    const [create, link] = queued.map(kept) as [OutboxWrite, OutboxWrite]

    expect(nextWrite([create, link])?.id).toBe(create.id)
    expect(nextWrite([create, link], new Set([create.id]))).toBeUndefined()
    // Once the create is sent, the link goes.
    expect(nextWrite([link])?.id).toBe(link.id)
  })

  it("shows the new Team on the Tournament at once, in place of the old one, which stays in the User's Teams", async () => {
    const { queued, save } = recorder()
    await saveTeamsheetDraft({ save, tournament: TOURNAMENT, body: BODY, names: NAMES })

    const shown = applyPending(
      ['tournament', TOURNAMENT.id],
      TOURNAMENT,
      queued.map(kept),
    ) as TournamentView

    expect(shown.team?.name).toBe('Portland Regional Team')
    expect(shown.team?.teamId).toBe(queued[0]!.subject.teamId)
    // Nothing is queued against the old Team or the Rounds: only the create and the link.
    expect(queued.flatMap((w) => w.series)).not.toContain(`team:${OLD_TEAM.teamId}`)
  })

  it('links the Team as the server made it when the create was sent at once', async () => {
    const made = {
      id: 'ignored',
      name: 'Made by the server',
      regulation: 'M-C',
      pokemon: [],
      legality: { regulation: 'M-C', status: 'legal', problems: [] },
    } as unknown as TeamView
    const { queued, save } = recorder((draft) =>
      draft.kind === 'add-team'
        ? {
            sent: true,
            body: { team: { ...made, id: draft.subject.teamId! }, warnings: [] },
          }
        : { sent: false },
    )

    await saveTeamsheetDraft({ save, tournament: TOURNAMENT, body: BODY, names: NAMES })

    const link = kept(queued[1]!)
    const shown = applyPending(['tournament', TOURNAMENT.id], TOURNAMENT, [link]) as TournamentView
    expect(shown.team?.name).toBe('Made by the server')
  })

  it('links nothing when the server refuses the Team, and says why', async () => {
    const { queued, save } = recorder((draft) =>
      draft.kind === 'add-team'
        ? new RejectedChange(400, 'Check the highlighted fields.')
        : { sent: false },
    )

    await expect(
      saveTeamsheetDraft({ save, tournament: TOURNAMENT, body: BODY, names: NAMES }),
    ).rejects.toThrow('Check the highlighted fields.')
    expect(queued.map((w) => w.kind)).toEqual(['add-team'])
  })
})
