import { afterEach, describe, expect, it } from 'vitest'
import { inArray } from 'drizzle-orm'
import { regulation } from '../src/db/schema'
import { setUpSuperadmin } from '../src/superadmin-account'
import { type TestApp, cookieFrom, createTestApp, del, get, json, post, put, signUp } from './app'

const incineroar = {
  species: 'incineroar',
  item: 'sitrusberry',
  ability: 'intimidate',
  nature: 'careful',
  moves: ['fakeout', 'partingshot'],
  statPoints: { hp: 32, atk: 2, def: 0, spa: 0, spd: 32, spe: 0 },
}

let t: TestApp | undefined
afterEach(async () => {
  await t?.client.close()
  t = undefined
})

/** An install with its first-account Admin (Ash) and a plain User (Misty), each logged in. */
async function install(options: { slowWritesMs?: number } = {}) {
  t = await createTestApp(options)
  const admin = (await signUp(t.app, 'ash@example.com')).cookie
  const user = (await signUp(t.app, 'misty@example.com')).cookie
  return { app: t.app, admin, user }
}

const calendarOf = async (app: TestApp['app'], cookie: string) =>
  json(await get(app, '/api/calendar', cookie))

describe('an Admin editing Regulations', () => {
  it('adds one, which /api/calendar lists as not checked', async () => {
    const { app, admin } = await install()
    const res = await post(
      app,
      '/api/admin/regulations',
      { name: ' M-E ', start: '2027-03-03' },
      admin,
    )
    expect(res.status).toBe(201)
    expect(await json(res)).toEqual({ regulation: 'M-E', start: '2027-03-03', checked: false })

    const { regulations } = await calendarOf(app, admin)
    expect(
      regulations.map((r: { regulation: string; checked: boolean }) => [r.regulation, r.checked]),
    ).toEqual([
      ['M-A', false],
      ['M-B', true],
      ['M-C', true],
      ['M-D', true],
      ['M-E', false],
    ])
  })

  it('refuses an overlap, a start in use, a name in use and the name “all”', async () => {
    const { app, admin } = await install()
    const overlap = await post(
      app,
      '/api/admin/regulations',
      { name: 'M-E', start: '2027-03-01' },
      admin,
    )
    expect(overlap.status).toBe(400)
    expect(await json(overlap)).toEqual({
      error: 'Invalid request',
      fields: { start: 'This overlaps M-D, which runs until 2027-03-02.' },
    })

    const sameStart = await post(
      app,
      '/api/admin/regulations',
      { name: 'M-E', start: '2026-12-02' },
      admin,
    )
    expect(sameStart.status).toBe(400)

    const taken = await post(
      app,
      '/api/admin/regulations',
      { name: 'M-C', start: '2027-06-01' },
      admin,
    )
    expect(taken.status).toBe(409)
    expect(await json(taken)).toEqual({
      error: 'There is already a Regulation called M-C.',
      fields: { name: 'There is already a Regulation called M-C.' },
    })

    const all = await post(
      app,
      '/api/admin/regulations',
      { name: 'All', start: '2027-06-01' },
      admin,
    )
    expect(all.status).toBe(400)
    expect((await json(all)).fields.name).toBe('A Regulation can’t be called “all”.')
    expect((await calendarOf(app, admin)).regulations).toHaveLength(4)
  })

  it('renames one, and a Team and Tournament follow the new name', async () => {
    const { app, admin } = await install()
    const { team } = await json(
      await post(
        app,
        '/api/teams',
        { name: 'Rain', regulation: 'M-D', pokemon: [incineroar] },
        admin,
      ),
    )
    const tournament = await json(
      await post(
        app,
        '/api/tournaments',
        { name: 'Cup', startDate: '2026-12-10', eventTier: 'local', regulation: 'M-D' },
        admin,
      ),
    )

    const res = await put(
      app,
      '/api/admin/regulations/M-D',
      { name: 'M-D2', start: '2026-12-02', end: '2027-03-31' },
      admin,
    )
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({
      regulation: 'M-D2',
      start: '2026-12-02',
      end: '2027-03-31',
      checked: false,
    })
    expect((await json(await get(app, `/api/teams/${team.id}`, admin))).regulation).toBe('M-D2')
    expect(
      (await json(await get(app, `/api/tournaments/${tournament.id}`, admin))).regulation,
    ).toBe('M-D2')

    // Renaming onto another's name, or editing one that isn't there.
    const taken = await put(
      app,
      '/api/admin/regulations/M-D2',
      { name: 'M-C', start: '2026-12-02' },
      admin,
    )
    expect(taken.status).toBe(409)
    expect(
      (await put(app, '/api/admin/regulations/M-Z', { name: 'M-Z', start: '2028-01-01' }, admin))
        .status,
    ).toBe(404)
  })

  it('deletes one nothing uses, and refuses one in use with the counts', async () => {
    const { app, admin, user } = await install()
    await post(app, '/api/teams', { name: 'Rain', regulation: 'M-C', pokemon: [incineroar] }, admin)
    await post(app, '/api/teams', { name: 'Sun', regulation: 'M-C', pokemon: [incineroar] }, user)
    await post(
      app,
      '/api/tournaments',
      { name: 'Cup', startDate: '2026-10-01', eventTier: 'local', regulation: 'M-C' },
      user,
    )

    const inUse = await del(app, '/api/admin/regulations/M-C', admin)
    expect(inUse.status).toBe(409)
    expect(await json(inUse)).toEqual({
      error: 'Used by 2 Teams and 1 Tournament.',
      teams: 2,
      tournaments: 1,
    })

    expect((await del(app, '/api/admin/regulations/M-A', admin)).status).toBe(204)
    expect(
      (await calendarOf(app, admin)).regulations.map((r: { regulation: string }) => r.regulation),
    ).toEqual(['M-B', 'M-C', 'M-D'])
    expect((await del(app, '/api/admin/regulations/M-A', admin)).status).toBe(404)
  })

  it('refuses to delete the last Regulation', async () => {
    const { app, admin } = await install()
    await t!.db.delete(regulation)
    await t!.db.insert(regulation).values({ name: 'M-A', start: '2026-04-08' })
    const res = await del(app, '/api/admin/regulations/M-A', admin)
    expect(res.status).toBe(409)
    expect(await json(res)).toEqual({
      error: 'The calendar needs at least one Regulation.',
      teams: 0,
      tournaments: 0,
    })
  })
})

describe('an Admin editing Seasons', () => {
  it('adds, changes and deletes one', async () => {
    const { app, admin } = await install()
    const created = await post(
      app,
      '/api/admin/seasons',
      { year: 2028, start: '2027-08-30' },
      admin,
    )
    expect(created.status).toBe(201)
    expect(await json(created)).toEqual({
      id: '2028',
      name: '2028 Season',
      start: '2027-08-30',
      partial: false,
    })

    const changed = await put(
      app,
      '/api/admin/seasons/2028',
      { year: 2029, start: '2028-08-28', end: '2029-08-30', partial: true },
      admin,
    )
    expect(changed.status).toBe(200)
    expect(await json(changed)).toEqual({
      id: '2029',
      name: '2029 Season',
      start: '2028-08-28',
      end: '2029-08-30',
      partial: true,
    })

    expect((await del(app, '/api/admin/seasons/2029', admin)).status).toBe(204)
    expect((await calendarOf(app, admin)).seasons.map((s: { id: string }) => s.id)).toEqual([
      '2026',
      '2027',
    ])
  })

  it('refuses a year in use, a year that isn’t real and an overlap', async () => {
    const { app, admin } = await install()
    const taken = await post(app, '/api/admin/seasons', { year: 2027, start: '2027-08-30' }, admin)
    expect(taken.status).toBe(409)
    expect((await json(taken)).fields.year).toBe('There is already a Season ending in 2027.')

    expect(
      (await post(app, '/api/admin/seasons', { year: 28, start: '2027-08-30' }, admin)).status,
    ).toBe(400)

    const overlap = await post(
      app,
      '/api/admin/seasons',
      { year: 2025, start: '2025-08-01', end: '2026-04-08' },
      admin,
    )
    expect(overlap.status).toBe(400)
    expect((await json(overlap)).fields.end).toBe(
      'This overlaps 2026 Season, which starts on 2026-04-08.',
    )

    const intoNext = await put(
      app,
      '/api/admin/seasons/2026',
      { year: 2026, start: '2026-04-08', end: '2026-09-01', partial: true },
      admin,
    )
    expect(intoNext.status).toBe(400)
    expect(
      (await put(app, '/api/admin/seasons/2030', { year: 2030, start: '2030-01-01' }, admin))
        .status,
    ).toBe(404)
  })
})

describe('who may edit the calendar', () => {
  it('lets the Superadmin in, and answers 403 to a plain User', async () => {
    const { app, user } = await install()
    await setUpSuperadmin(t!.auth, 'superadmin password')
    const superadmin = cookieFrom(
      await post(app, '/api/auth/sign-in/username', {
        username: 'superadmin',
        password: 'superadmin password',
      }),
    )
    expect(
      (await post(app, '/api/admin/regulations', { name: 'M-E', start: '2027-03-03' }, superadmin))
        .status,
    ).toBe(201)
    expect(
      (await post(app, '/api/admin/seasons', { year: 2028, start: '2027-08-30' }, superadmin))
        .status,
    ).toBe(201)

    const attempts = [
      post(app, '/api/admin/regulations', { name: 'M-F', start: '2027-06-01' }, user),
      put(app, '/api/admin/regulations/M-E', { name: 'M-F', start: '2027-03-03' }, user),
      del(app, '/api/admin/regulations/M-E', user),
      post(app, '/api/admin/seasons', { year: 2029, start: '2028-08-28' }, user),
      put(app, '/api/admin/seasons/2028', { year: 2028, start: '2027-08-31' }, user),
      del(app, '/api/admin/seasons/2028', user),
    ]
    for (const res of await Promise.all(attempts)) {
      expect(res.status).toBe(403)
      expect(await res.json()).toEqual({ error: 'Not allowed' })
    }
    const { regulations, seasons } = await calendarOf(app, user)
    expect(regulations.map((r: { regulation: string }) => r.regulation)).toContain('M-E')
    expect(seasons.map((s: { id: string }) => s.id)).toContain('2028')
    expect((await app.request('/api/admin/regulations', { method: 'POST' })).status).toBe(401)
  })

  it('still keeps an Admin out of granting the Admin role', async () => {
    const { app, admin } = await install()
    expect((await get(app, '/api/admin/users', admin)).status).toBe(403)
  })
})

// PGlite answers one query at a time, so these hold every write back (`slowWritesMs`) to leave the
// gap a real Postgres has between a request's checks and its write. Two Admins saving in that gap
// must not leave the calendar overlapping or empty.
describe('two Admins editing the calendar at the same moment', () => {
  const SLOW = 50
  const statuses = (responses: Response[]) => responses.map((res) => res.status).sort()

  /** Every Regulation or Season starts after the one before it ends. */
  function expectNoOverlap(items: { start: string; end?: string }[]) {
    const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start))
    sorted.slice(1).forEach(({ start }, i) => {
      const before = sorted[i]!
      expect(start).not.toBe(before.start)
      if (before.end) expect(before.end < start).toBe(true)
    })
  }

  it.each([
    ['overlap', { start: '2027-05-01', end: '2027-08-30' }],
    ['start on the same day', { start: '2027-03-03', end: '2027-08-30' }],
  ])('saves one of two Regulations that %s', async (_, second) => {
    const { app, admin } = await install({ slowWritesMs: SLOW })
    const responses = await Promise.all([
      post(
        app,
        '/api/admin/regulations',
        { name: 'M-E', start: '2027-03-03', end: '2027-06-30' },
        admin,
      ),
      post(app, '/api/admin/regulations', { name: 'M-F', ...second }, admin),
    ])
    expect(statuses(responses).map((s) => (s === 201 ? 201 : 'refused'))).toEqual([201, 'refused'])
    const { regulations } = await calendarOf(app, admin)
    expect(regulations).toHaveLength(5)
    expectNoOverlap(regulations)
  })

  it.each([
    ['overlap', { year: 2029, start: '2028-03-01', end: '2029-06-30' }],
    ['start on the same day', { year: 2029, start: '2027-08-30', end: '2029-06-30' }],
  ])('saves one of two Seasons that %s', async (_, second) => {
    const { app, admin } = await install({ slowWritesMs: SLOW })
    const responses = await Promise.all([
      post(
        app,
        '/api/admin/seasons',
        { year: 2028, start: '2027-08-30', end: '2028-06-30' },
        admin,
      ),
      post(app, '/api/admin/seasons', second, admin),
    ])
    expect(statuses(responses).map((s) => (s === 201 ? 201 : 'refused'))).toEqual([201, 'refused'])
    const { seasons } = await calendarOf(app, admin)
    expect(seasons).toHaveLength(3)
    expectNoOverlap(seasons)
  })

  it('keeps one of the last two Regulations when both are deleted', async () => {
    const { app, admin } = await install({ slowWritesMs: SLOW })
    await t!.db.delete(regulation).where(inArray(regulation.name, ['M-A', 'M-B']))
    const responses = await Promise.all([
      del(app, '/api/admin/regulations/M-C', admin),
      del(app, '/api/admin/regulations/M-D', admin),
    ])
    expect(statuses(responses)).toEqual([204, 409])
    expect((await calendarOf(app, admin)).regulations).toHaveLength(1)
  })

  it('refuses a Regulation’s new dates, or a new Regulation, when the other lands first', async () => {
    const { app, admin } = await install({ slowWritesMs: SLOW })
    const responses = await Promise.all([
      put(
        app,
        '/api/admin/regulations/M-D',
        { name: 'M-D', start: '2026-12-02', end: '2027-03-31' },
        admin,
      ),
      post(app, '/api/admin/regulations', { name: 'M-E', start: '2027-03-03' }, admin),
    ])
    expect(statuses(responses).map((s) => (s === 201 || s === 200 ? 'saved' : 'refused'))).toEqual([
      'saved',
      'refused',
    ])
    expectNoOverlap((await calendarOf(app, admin)).regulations)
  })

  it('refuses a Season’s new dates, or a new Season, when the other lands first', async () => {
    const { app, admin } = await install({ slowWritesMs: SLOW })
    const responses = await Promise.all([
      put(
        app,
        '/api/admin/seasons/2027',
        { year: 2027, start: '2026-08-31', end: '2027-09-30' },
        admin,
      ),
      post(app, '/api/admin/seasons', { year: 2028, start: '2027-08-30' }, admin),
    ])
    expect(statuses(responses).map((s) => (s === 201 || s === 200 ? 'saved' : 'refused'))).toEqual([
      'saved',
      'refused',
    ])
    expectNoOverlap((await calendarOf(app, admin)).seasons)
  })

  it.each([
    [
      'Regulation',
      'regulations',
      ['/api/admin/regulations/M-D', { name: 'M-D', start: '2027-03-03' }],
      ['/api/admin/regulations', { name: 'M-E', start: '2027-03-03' }],
    ],
    [
      'Season',
      'seasons',
      ['/api/admin/seasons/2027', { year: 2027, start: '2027-08-30' }],
      ['/api/admin/seasons', { year: 2028, start: '2027-08-30' }],
    ],
  ] as const)(
    'refuses a %s’s new start, or a new one, on the same day when the other lands first',
    async (_, list, [putPath, putBody], [postPath, postBody]) => {
      const { app, admin } = await install({ slowWritesMs: SLOW })
      const responses = await Promise.all([
        put(app, putPath, putBody, admin),
        post(app, postPath, postBody, admin),
      ])
      expect(
        statuses(responses).map((s) => (s === 201 || s === 200 ? 'saved' : 'refused')),
      ).toEqual(['saved', 'refused'])
      expectNoOverlap((await calendarOf(app, admin))[list])
    },
  )
})
