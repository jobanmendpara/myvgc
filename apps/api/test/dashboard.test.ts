import { afterEach, describe, expect, it, vi } from 'vitest'
import { type TestApp, createTestApp, get, json, post, signUp } from './app'

describe('GET /api/dashboard', () => {
  let t: TestApp
  let ash: string
  afterEach(async () => {
    await t?.client.close()
    vi.useRealTimers()
  })

  /**
   * Pins the server's today, so a test doesn't start failing on the day the calendar's next
   * Regulation starts (MYVGC-623). Only Date is faked: PGlite and the routes keep real timers.
   */
  const pinToday = (day: string) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(`${day}T12:00:00`))
  }

  async function setUp() {
    t = await createTestApp()
    ash = (await signUp(t.app, 'ash@example.com')).cookie
    // One win at each Tournament, so the number of wins counts the Tournaments included.
    const add = async (fields: object) => {
      const { id } = await json(
        await post(t.app, '/api/tournaments', { eventTier: 'regional', ...fields }, ash),
      )
      await post(
        t.app,
        `/api/tournaments/${id}/rounds`,
        { result: 'win', newOpponentName: 'X' },
        ash,
      )
    }
    await add({
      name: 'M-A Regional',
      startDate: '2026-05-01',
      regulation: 'M-A',
      championshipPoints: 50,
    })
    await add({
      name: 'M-B online',
      startDate: '2026-07-01',
      regulation: 'M-B',
      eventTier: 'online',
      online: true,
    })
    await add({
      name: 'M-C Regional',
      startDate: '2026-09-19',
      regulation: 'M-C',
      championshipPoints: 80,
    })
    await add({
      name: 'M-C locals',
      startDate: '2026-10-10',
      regulation: 'M-C',
      eventTier: 'local',
    })
  }
  const dashboard = async (query = '') => json(await get(t.app, `/api/dashboard${query}`, ash))

  // A day after every Tournament above, in M-C, and a day in the Regulation after it, when the
  // dashboard's default holds none of them.
  it.each([
    { day: '2026-11-01', current: 'M-C', wins: 2 },
    { day: '2026-12-10', current: 'M-D', wins: 0 },
  ])('defaults to the current Regulation and says so, on $day', async ({ day, current, wins }) => {
    pinToday(day)
    await setUp()
    expect((await json(await get(t.app, '/api/calendar', ash))).currentRegulation).toBe(current)
    const body = await dashboard()
    expect(body.filters).toMatchObject({ regulation: current, season: null, from: null, to: null })
    expect(body.summary.rounds.wins).toBe(wins)
  })

  it('filters by Regulation, or includes every Regulation', async () => {
    await setUp()
    expect((await dashboard('?regulation=M-B')).summary.rounds.wins).toBe(1)
    expect((await dashboard('?regulation=all')).summary.rounds.wins).toBe(4)
  })

  it('filters by Season, using its dates', async () => {
    await setUp()
    const body = await dashboard('?regulation=all&season=2026')
    expect(body.filters).toMatchObject({ season: '2026', from: '2026-04-08', to: '2026-08-30' })
    expect(body.summary.rounds.wins).toBe(2)
    expect(body.summary.championshipPoints).toEqual([
      { season: { id: '2026', name: '2026 Season', partial: true }, points: 50 },
    ])
    expect(body.summary.includesPartialSeason).toBe(true)
  })

  it('filters by a date range, Event tier and setting', async () => {
    await setUp()
    expect(
      (await dashboard('?regulation=all&from=2026-07-01&to=2026-09-19')).summary.rounds.wins,
    ).toBe(2)
    expect(
      (await dashboard('?regulation=all&eventTier=regional&eventTier=local')).summary.rounds.wins,
    ).toBe(3)
    expect((await dashboard('?regulation=all&setting=online')).summary.rounds.wins).toBe(1)
    expect((await dashboard('?regulation=all&setting=in-person')).summary.rounds.wins).toBe(3)
  })

  it('refuses a Season together with a date range, and unknown Seasons', async () => {
    await setUp()
    const both = await get(t.app, '/api/dashboard?season=2026&from=2026-05-01', ash)
    expect(both.status).toBe(400)
    expect((await json(both)).fields).toHaveProperty('season')
    expect((await get(t.app, '/api/dashboard?season=1999', ash)).status).toBe(400)
    expect((await get(t.app, '/api/dashboard?regulation=', ash)).status).toBe(400)
    // A Regulation the calendar lacks, such as one a device still lists after it was renamed.
    expect((await dashboard('?regulation=H')).summary.rounds.wins).toBe(0)
  })

  it('only counts the User’s own Tournaments', async () => {
    await setUp()
    const misty = (await signUp(t.app, 'misty@example.com')).cookie
    const body = await json(await get(t.app, '/api/dashboard?regulation=all', misty))
    expect(body.summary.tournamentsPlayed).toBe(0)
  })

  describe('latestTournament', () => {
    it('is null when no Tournament has started', async () => {
      t = await createTestApp()
      ash = (await signUp(t.app, 'ash@example.com')).cookie
      expect((await dashboard()).latestTournament).toBeNull()
      await post(
        t.app,
        '/api/tournaments',
        { name: 'Later', eventTier: 'regional', startDate: '2099-01-01', regulation: 'M-C' },
        ash,
      )
      expect((await dashboard()).latestTournament).toBeNull()
    })

    it('is the newest started Tournament, whatever the filters, and skips Upcoming ones', async () => {
      await setUp()
      await post(
        t.app,
        '/api/tournaments',
        { name: 'Later', eventTier: 'regional', startDate: '2099-01-01', regulation: 'M-C' },
        ash,
      )
      // Filters that match only the oldest Tournament leave the latest one as it was.
      const body = await dashboard('?regulation=M-A')
      expect(body.summary.tournamentsPlayed).toBe(1)
      expect(body.latestTournament).toMatchObject({
        name: 'M-C locals',
        startDate: '2026-10-10',
        eventTier: 'local',
        rounds: 1,
        record: { swiss: { wins: 1, losses: 0, ties: 0 }, topCut: { wins: 0, losses: 0, ties: 0 } },
        lastRound: { phase: 'swiss', result: 'win', opponent: { displayName: 'X' } },
        placement: null,
        dropped: false,
      })
    })

    it('has no last Round before the first one is played', async () => {
      t = await createTestApp()
      ash = (await signUp(t.app, 'ash@example.com')).cookie
      await post(
        t.app,
        '/api/tournaments',
        { name: 'Fresh', eventTier: 'local', startDate: '2026-01-02', regulation: 'M-A' },
        ash,
      )
      expect((await dashboard()).latestTournament).toMatchObject({
        name: 'Fresh',
        rounds: 0,
        lastRound: null,
      })
    })

    it('only looks at the User’s own Tournaments', async () => {
      await setUp()
      const misty = (await signUp(t.app, 'misty@example.com')).cookie
      expect((await json(await get(t.app, '/api/dashboard', misty))).latestTournament).toBeNull()
    })
  })
})
