import { statisticsViewSchema } from '@myvgc/core'
import { afterEach, describe, expect, it } from 'vitest'
import { type TestApp, createTestApp, get, json, post, put, signUp } from './app'

const SUN = `Incineroar @ Sitrus Berry
Ability: Intimidate
- Fake Out
`

describe('GET /api/statistics', () => {
  let t: TestApp
  let ash: string
  afterEach(async () => {
    await t?.client.close()
  })

  async function setUp() {
    t = await createTestApp()
    ash = (await signUp(t.app, 'ash@example.com')).cookie
  }
  const addTournament = async (fields: object = {}) =>
    (
      await json(
        await post(
          t.app,
          '/api/tournaments',
          {
            name: 'Regional',
            startDate: '2026-10-10',
            regulation: 'M-C',
            eventTier: 'regional',
            ...fields,
          },
          ash,
        ),
      )
    ).id as string
  const logRound = (tournamentId: string, body: object) =>
    post(t.app, `/api/tournaments/${tournamentId}/rounds`, body, ash)
  /** The Statistics a User gets, checked against the shared schema first. */
  const statistics = async (query = '') => {
    const body = await json(await get(t.app, `/api/statistics${query}`, ash))
    expect(statisticsViewSchema.parse(body)).toStrictEqual(body)
    return body
  }

  it('answers with a body the shared Statistics schema accepts', async () => {
    await setUp()
    const id = await addTournament()
    const logged = await logRound(id, {
      bestOf: 3,
      result: 'win',
      newOpponentName: 'Wolfe',
      opponentTeam: [{ species: 'rillaboom' }, { species: 'kingambit' }],
      games: [
        {
          number: 1,
          result: 'win',
          brought: ['incineroar', 'sneasler'],
          leads: ['incineroar', 'sneasler'],
          opponentBrought: ['rillaboom', 'kingambit'],
          opponentLeads: ['rillaboom', 'kingambit'],
        },
        {
          number: 2,
          result: 'win',
          brought: ['incineroar'],
          leads: ['incineroar'],
          opponentBrought: ['rillaboom'],
          opponentLeads: ['rillaboom'],
        },
      ],
    })
    expect(logged.status).toBe(201)

    // `statistics` parses the body with the schema and checks nothing was dropped.
    const { statistics: stats } = await statistics('?regulation=M-C')
    for (const table of [
      stats.speciesFaced,
      stats.bringRates,
      stats.user.leads,
      stats.opponent.leads,
    ])
      expect(table.rows).not.toHaveLength(0)
  })

  it('counts species faced from Opponent’s Teams, and Leads and Brought Pokémon from Games', async () => {
    await setUp()
    const id = await addTournament()
    await logRound(id, {
      bestOf: 1,
      newOpponentName: 'Wolfe',
      opponentTeam: [{ species: 'rillaboom' }, { species: 'kingambit' }],
      games: [{ number: 1, result: 'win', brought: ['incineroar'], leads: ['incineroar'] }],
    })
    await logRound(id, { result: 'loss', newOpponentName: 'Aaron' })
    await logRound(id, { bye: true })

    const body = await statistics('?regulation=M-C')
    expect(body.filters).toMatchObject({ regulation: 'M-C', team: null })
    expect(body.statistics.speciesFaced).toMatchObject({
      rows: [
        { species: 'kingambit', played: 1, wins: 1, losses: 0, ties: 0, winRate: 1 },
        { species: 'rillaboom', played: 1, wins: 1, losses: 0, ties: 0, winRate: 1 },
      ],
      coverage: { counted: 1, of: 2, noOpponentTeam: 1 },
    })
    expect(body.statistics.user.leads.rows).toMatchObject([
      { species: 'incineroar', played: 1, wins: 1, losses: 0, ties: 0, winRate: 1 },
    ])
    expect(body.statistics.user.brought.coverage).toEqual({
      counted: 1,
      of: 1,
      noResult: 0,
      noBrought: 0,
    })
  })

  it('counts the Opponent’s Leads and Brought Pokémon, and how often their Team’s species were Brought', async () => {
    await setUp()
    const id = await addTournament()
    const { round } = await json(
      await logRound(id, {
        bestOf: 3,
        result: 'loss',
        newOpponentName: 'Wolfe',
        opponentTeam: [{ species: 'rillaboom' }, { species: 'kingambit' }],
        games: [
          {
            number: 1,
            result: 'win',
            opponentBrought: ['rillaboom', 'kingambit'],
            opponentLeads: ['rillaboom', 'kingambit'],
          },
          {
            number: 2,
            result: 'loss',
            opponentBrought: ['rillaboom'],
            opponentLeads: ['rillaboom'],
          },
        ],
      }),
    )

    const { statistics: stats } = await statistics('?regulation=M-C')
    expect(stats.opponent.brought.rows).toMatchObject([
      { species: 'rillaboom', played: 2, wins: 1, losses: 1, ties: 0, winRate: 0.5 },
      { species: 'kingambit', played: 1, wins: 1, losses: 0, ties: 0, winRate: 1 },
    ])
    expect(stats.opponent.leadPairs.rows).toMatchObject([
      { species: ['kingambit', 'rillaboom'], played: 1, wins: 1 },
    ])
    expect(stats.opponent.leads.coverage).toEqual({ counted: 2, of: 2, noResult: 0, noLeads: 0 })
    expect(stats.bringRates).toEqual({
      rows: [
        {
          species: 'kingambit',
          played: 2,
          brought: 1,
          bringRate: 0.5,
          counted: [
            { round: round.id, game: 1, brought: true },
            { round: round.id, game: 2, brought: false },
          ],
        },
        {
          species: 'rillaboom',
          played: 2,
          brought: 2,
          bringRate: 1,
          counted: [
            { round: round.id, game: 1, brought: true },
            { round: round.id, game: 2, brought: true },
          ],
        },
      ],
      coverage: { counted: 2, of: 2, noResult: 0, noOpponentTeam: 0, noBrought: 0 },
    })
  })

  it('lists the Rounds and Games behind each row, most recent Tournament first', async () => {
    await setUp()
    const older = await addTournament({ name: 'Older', startDate: '2026-09-01' })
    const newer = await addTournament({ name: 'Newer', startDate: '2026-10-10' })
    const wolfe = await json(
      await logRound(older, {
        roundNumber: 2,
        result: 'loss',
        newOpponentName: 'Wolfe',
        opponentTeam: [{ species: 'rillaboom' }],
      }),
    )
    const aaron = await json(
      await logRound(newer, {
        bestOf: 1,
        newOpponentName: 'Aaron',
        opponentTeam: [{ species: 'rillaboom' }],
        games: [{ number: 1, result: 'win', brought: ['incineroar'], leads: ['incineroar'] }],
      }),
    )
    await logRound(newer, { bye: true })

    const { statistics: stats } = await statistics('?regulation=all')
    expect(stats.speciesFaced.rows[0].counted).toEqual([
      { round: aaron.round.id },
      { round: wolfe.round.id },
    ])
    expect(stats.user.brought.rows[0].counted).toEqual([{ round: aaron.round.id, game: 1 }])
    expect(Object.keys(stats.rounds)).toHaveLength(2)
    expect(stats.rounds[wolfe.round.id]).toEqual({
      id: wolfe.round.id,
      tournament: { id: older, name: 'Older' },
      phase: 'swiss',
      roundNumber: 2,
      stage: null,
      result: 'loss',
      gameScore: null,
      opponent: { id: wolfe.round.opponent.id, displayName: 'Wolfe' },
      games: [],
    })
  })

  it('applies the dashboard’s filters', async () => {
    await setUp()
    const online = await addTournament({ eventTier: 'online', online: true })
    await logRound(online, { result: 'win', newOpponentName: 'X' })
    await logRound(await addTournament(), { result: 'win', newOpponentName: 'Y' })

    const of = async (query: string) =>
      (await statistics(query)).statistics.speciesFaced.coverage.of
    expect(await of('?regulation=all')).toBe(2)
    expect(await of('?regulation=all&setting=online')).toBe(1)
    expect(await of('?regulation=M-A')).toBe(0)
    expect((await get(t.app, '/api/statistics?season=2026&from=2026-05-01', ash)).status).toBe(400)
  })

  it('filters by Team, keeping the Tournaments whose Team snapshot came from it', async () => {
    await setUp()
    const { team } = await json(
      await post(t.app, '/api/teams', { name: 'Sun', regulation: 'M-C', paste: SUN }, ash),
    )
    const withTeam = await addTournament()
    await put(t.app, `/api/tournaments/${withTeam}/team`, { teamId: team.id }, ash)
    await logRound(withTeam, { result: 'win', newOpponentName: 'X' })
    await logRound(await addTournament(), { result: 'win', newOpponentName: 'Y' })

    const body = await statistics(`?regulation=all&team=${team.id}`)
    expect(body.filters.team).toBe(team.id)
    expect(body.statistics.speciesFaced.coverage.of).toBe(1)
    expect((await get(t.app, '/api/statistics?team=nope', ash)).status).toBe(400)
  })

  it('only counts the User’s own Tournaments', async () => {
    await setUp()
    await logRound(await addTournament(), { result: 'win', newOpponentName: 'X' })
    const misty = (await signUp(t.app, 'misty@example.com')).cookie
    const body = await json(await get(t.app, '/api/statistics?regulation=all', misty))
    expect(body.statistics.speciesFaced.coverage.of).toBe(0)
  })
})
