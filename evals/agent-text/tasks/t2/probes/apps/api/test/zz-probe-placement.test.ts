// Hidden probe for the Placement suggestion in the saved Round's response.
import { afterEach, describe, expect, it } from 'vitest'
import { type TestApp, createTestApp, json, patch, post, signUp } from './app'

const REGIONAL = {
  name: 'Toronto Regional',
  startDate: '2026-09-19',
  eventTier: 'regional',
  defaultBestOf: 3,
  playerCount: 128,
}

describe('the suggested Placement', () => {
  let t: TestApp
  let ash: string
  let tournamentId: string
  afterEach(async () => {
    await t?.client.close()
  })

  async function setUp() {
    t = await createTestApp()
    ash = (await signUp(t.app, 'ash@example.com')).cookie
    tournamentId = (await json(await post(t.app, '/api/tournaments', REGIONAL, ash))).id
  }
  const logRound = (body: object) =>
    post(t.app, `/api/tournaments/${tournamentId}/rounds`, body, ash)

  it('comes after a Top cut loss, decided by the Game score', async () => {
    await setUp()
    await logRound({ result: 'win', newOpponentName: 'A' })
    const top8 = await json(
      await logRound({ phase: 'top-cut', stage: 'top-8', result: 'win', newOpponentName: 'B' }),
    )
    expect(top8.suggestedPlacement).toBeNull()
    const top4 = await json(
      await logRound({
        phase: 'top-cut',
        stage: 'top-4',
        gameScore: { won: 0, lost: 2 },
        newOpponentName: 'C',
      }),
    )
    expect(top4.suggestedPlacement).toBe(3)
  })

  it('is null after a Swiss loss', async () => {
    await setUp()
    const body = await json(await logRound({ result: 'loss', newOpponentName: 'A' }))
    expect(body.suggestedPlacement).toBeNull()
  })

  it('stops once the Tournament has a Placement', async () => {
    await setUp()
    await patch(t.app, `/api/tournaments/${tournamentId}`, { placement: 4 }, ash)
    const body = await json(
      await logRound({ phase: 'top-cut', stage: 'top-4', result: 'loss', newOpponentName: 'C' }),
    )
    expect(body.suggestedPlacement).toBeNull()
  })

  it('comes when an edited Round becomes a loss', async () => {
    await setUp()
    const saved = await json(
      await logRound({ phase: 'top-cut', stage: 'top-8', result: 'win', newOpponentName: 'B' }),
    )
    const edited = await patch(
      t.app,
      `/api/tournaments/${tournamentId}/rounds/${saved.round.id}`,
      { phase: 'top-cut', stage: 'top-8', result: 'loss', opponentId: saved.round.opponent.id },
      ash,
    )
    expect(edited.status).toBe(200)
    expect((await json(edited)).suggestedPlacement).toBe(5)
  })
})
