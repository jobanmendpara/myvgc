import { eq, sql } from 'drizzle-orm'
import { afterEach, describe, expect, it } from 'vitest'
import { regulation, season } from '../src/db/schema'
import { type TestApp, createTestApp, get, json, patch, post, put, signUp } from './app'

const incineroar = {
  species: 'incineroar',
  item: 'sitrusberry',
  ability: 'intimidate',
  nature: 'careful',
  moves: ['fakeout', 'partingshot'],
  statPoints: { hp: 32, atk: 2, def: 0, spa: 0, spd: 32, spe: 0 },
}

describe('The calendar in the database', () => {
  let t: TestApp
  let ash: string
  afterEach(async () => {
    await t?.client.close()
  })

  async function setUp() {
    t = await createTestApp()
    ash = (await signUp(t.app, 'ash@example.com')).cookie
  }

  const unknown = {
    error: 'Invalid request',
    fields: {
      regulation:
        'Regulation M-Z isn’t on this install’s calendar: an Admin may have renamed or deleted it. Choose another Regulation.',
    },
  }

  it('is seeded with every Regulation and Season, which /api/calendar reads', async () => {
    await setUp()
    const body = await json(await get(t.app, '/api/calendar', ash))
    expect(body.regulations).toEqual([
      { regulation: 'M-A', start: '2026-04-08', end: '2026-06-16', checked: false },
      { regulation: 'M-B', start: '2026-06-17', end: '2026-09-08', checked: true },
      { regulation: 'M-C', start: '2026-09-09', end: '2026-12-01', checked: true },
      { regulation: 'M-D', start: '2026-12-02', end: '2027-03-02', checked: false },
    ])
    expect(body.seasons).toEqual([
      { id: '2026', name: '2026 Season', start: '2026-04-08', end: '2026-08-30', partial: true },
      { id: '2027', name: '2027 Season', start: '2026-08-31', partial: false },
    ])
  })

  it('shows an edit on the next request, ordered by start', async () => {
    await setUp()
    await t.db.insert(regulation).values({ name: 'M-0', start: '2026-01-01', end: '2026-04-07' })
    await t.db.insert(season).values({ id: '2028', name: '2028 Season', start: '2027-08-30' })
    const body = await json(await get(t.app, '/api/calendar', ash))
    expect(body.regulations[0]).toEqual({
      regulation: 'M-0',
      start: '2026-01-01',
      end: '2026-04-07',
      checked: false,
    })
    expect(body.seasons.at(-1)).toEqual({
      id: '2028',
      name: '2028 Season',
      start: '2027-08-30',
      partial: false,
    })
  })

  it('answers 400 to a write naming a Regulation the calendar lacks', async () => {
    await setUp()
    const create = await post(
      t.app,
      '/api/teams',
      { name: 'Rain', regulation: 'M-Z', pokemon: [incineroar] },
      ash,
    )
    expect(create.status).toBe(400)
    expect(await json(create)).toEqual(unknown)

    const { team } = await json(
      await post(
        t.app,
        '/api/teams',
        { name: 'Rain', regulation: 'M-C', pokemon: [incineroar] },
        ash,
      ),
    )
    const save = await put(
      t.app,
      `/api/teams/${team.id}`,
      { name: 'Rain', regulation: 'M-Z', notes: '', replicaTeamId: '', pokemon: [incineroar] },
      ash,
    )
    expect(save.status).toBe(400)
    expect(await json(save)).toEqual(unknown)

    const tournament = { name: 'Cup', startDate: '2026-10-01', eventTier: 'local' }
    const newTournament = await post(
      t.app,
      '/api/tournaments',
      { ...tournament, regulation: 'M-Z' },
      ash,
    )
    expect(newTournament.status).toBe(400)
    expect(await json(newTournament)).toEqual(unknown)

    const { id } = await json(await post(t.app, '/api/tournaments', tournament, ash))
    const change = await patch(t.app, `/api/tournaments/${id}`, { regulation: 'M-Z' }, ash)
    expect(change.status).toBe(400)
    expect(await json(change)).toEqual(unknown)
    expect((await json(await get(t.app, `/api/tournaments/${id}`, ash))).regulation).toBe('M-C')
  })

  it('takes a Regulation an Admin added, which MyVGC has no rules for yet', async () => {
    await setUp()
    await t.db.insert(regulation).values({ name: 'M-Z', start: '2027-06-01' })
    const res = await post(
      t.app,
      '/api/teams',
      { name: 'Rain', regulation: 'M-Z', pokemon: [incineroar] },
      ash,
    )
    expect(res.status).toBe(201)
    expect((await json(res)).team.legality).toEqual({
      regulation: 'M-Z',
      status: 'unchecked',
      problems: [],
    })
    const tournament = await json(
      await post(
        t.app,
        '/api/tournaments',
        { name: 'Cup', startDate: '2027-07-01', eventTier: 'local' },
        ash,
      ),
    )
    expect(tournament.regulation).toBe('M-Z')
  })

  it('carries a rename over to Teams and Tournaments, and keeps a Regulation in use', async () => {
    await setUp()
    const { team } = await json(
      await post(
        t.app,
        '/api/teams',
        { name: 'Rain', regulation: 'M-C', pokemon: [incineroar] },
        ash,
      ),
    )
    const tournament = await json(
      await post(
        t.app,
        '/api/tournaments',
        { name: 'Cup', startDate: '2026-10-01', eventTier: 'local' },
        ash,
      ),
    )
    await put(t.app, `/api/tournaments/${tournament.id}/team`, { teamId: team.id }, ash)

    await t.db.update(regulation).set({ name: 'M-C2' }).where(eq(regulation.name, 'M-C'))
    expect((await json(await get(t.app, `/api/teams/${team.id}`, ash))).regulation).toBe('M-C2')
    const renamed = await json(await get(t.app, `/api/tournaments/${tournament.id}`, ash))
    expect(renamed.regulation).toBe('M-C2')
    expect(renamed.team.regulation).toBe('M-C2')

    await expect(
      t.db.execute(sql`delete from ${regulation} where ${regulation.name} = 'M-C2'`),
    ).rejects.toThrow()
  })
})
