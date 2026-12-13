import { DATA_VERSION } from '@myvgc/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadConfig } from '../src/config'
import { setUpSuperadmin } from '../src/superadmin-account'
import { type TestApp, cookieFrom, createTestApp, get, json, post, signUp } from './app'

let t: TestApp | undefined
afterEach(async () => {
  vi.unstubAllGlobals()
  await t?.client.close()
  t = undefined
})

/** An install with its first-account Admin (Ash) and a plain User (Misty), each logged in. */
async function install(options: Parameters<typeof createTestApp>[0] = {}) {
  t = await createTestApp(options)
  const admin = (await signUp(t.app, 'ash@example.com')).cookie
  const user = (await signUp(t.app, 'misty@example.com')).cookie
  return { app: t.app, admin, user }
}

const PATH = '/api/admin/game-data'

describe('GET /api/admin/game-data', () => {
  it('answers an Admin with the versions, the commits, every Regulation and no corrections', async () => {
    const { app, admin } = await install({ releaseVersion: '0.3.1' })
    const res = await get(app, PATH, admin)
    expect(res.status).toBe(200)
    const view = await json(res)

    expect(view.myvgcVersion).toBe('0.3.1')
    expect(view.dataVersion).toBe(DATA_VERSION)
    expect(view.balanceCorrections).toEqual([])

    // The migrations seed the calendar: every Regulation, newest first, M-A with no rules.
    expect(view.regulations.map((r: { regulation: string }) => r.regulation)).toEqual([
      'M-D',
      'M-C',
      'M-B',
      'M-A',
    ])
    const [mD, mC, , mA] = view.regulations
    expect(mD).toMatchObject({
      frozen: false,
      commit: { sha: expect.stringMatching(/^[0-9a-f]{40}$/) },
    })
    expect(mC.frozen).toBe(true)
    expect(mA).toEqual({ regulation: 'M-A', commit: null, frozen: false })

    // Each commit has a date and a link to it on GitHub.
    for (const commit of view.commits) {
      expect(commit.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(commit.url).toBe(`https://github.com/smogon/pokemon-showdown/commit/${commit.sha}`)
      expect(commit.shortSha).toBe(commit.sha.slice(0, 8))
    }
    // The commits are the Data version's, no more and no fewer (with no corrections, it names
    // only commits).
    expect(view.commits.map((c: { shortSha: string }) => c.shortSha).sort()).toEqual(
      view.dataVersion.split('+').sort(),
    )
    expect(view.commits.flatMap((c: { regulations: string[] }) => c.regulations).sort()).toEqual([
      'M-B',
      'M-C',
      'M-D',
    ])
  })

  it.each([
    ['0.3.1', '0.3.1'],
    [' ', null],
    [undefined, null],
  ])(
    'names the release version the server is configured with (%j)',
    async (MYVGC_RELEASE_VERSION, myvgcVersion) => {
      const config = loadConfig({
        DATABASE_URL: 'postgres://myvgc:pw@db:5432/myvgc',
        BETTER_AUTH_SECRET: 'a'.repeat(32),
        APP_URL: 'http://localhost:3000',
        MYVGC_RELEASE_VERSION,
      })
      const { app, admin } = await install({ releaseVersion: config.MYVGC_RELEASE_VERSION ?? null })
      expect((await json(await get(app, PATH, admin))).myvgcVersion).toBe(myvgcVersion)
    },
  )

  it('reports the same Release version as the public health check', async () => {
    const { app, admin } = await install({ releaseVersion: '0.3.8' })
    const health = await json(await app.request('/api/health'))
    expect((await json(await get(app, PATH, admin))).myvgcVersion).toBe(health.version)
  })

  it('answers the Superadmin too', async () => {
    const { app } = await install()
    await setUpSuperadmin(t!.auth, 'superadmin password')
    const superadmin = cookieFrom(
      await post(app, '/api/auth/sign-in/username', {
        username: 'superadmin',
        password: 'superadmin password',
      }),
    )
    expect((await get(app, PATH, superadmin)).status).toBe(200)
  })

  it.each([
    ['left out', undefined],
    ['null', null],
  ])('has no version on a build with no release tag (%s)', async (_how, releaseVersion) => {
    const { app, admin } = await install({ releaseVersion })
    expect((await json(await get(app, PATH, admin))).myvgcVersion).toBeNull()
  })

  it('lists each injected Balance correction by display name, field, from and to', async () => {
    const { app, admin } = await install({
      gameData: {
        corrections: [
          { species: 'incineroar', field: 'spe', from: 60, to: 65 },
          { move: 'rockslide', field: 'chance', from: 30, to: 20 },
        ],
      },
    })
    const view = await json(await get(app, PATH, admin))
    expect(view.balanceCorrections).toEqual([
      { kind: 'species', name: 'Incineroar', field: 'spe', secondary: null, from: 60, to: 65 },
      { kind: 'move', name: 'Rock Slide', field: 'chance', secondary: null, from: 30, to: 20 },
    ])
    expect(view.dataVersion).toMatch(/\+[0-9a-f]{8}$/)
    expect(view.dataVersion).not.toBe(DATA_VERSION)
  })

  it('lists a Regulation an Admin adds, with no commit', async () => {
    const { app, admin } = await install()
    await post(app, '/api/admin/regulations', { name: 'M-E', start: '2027-03-03' }, admin)
    const view = await json(await get(app, PATH, admin))
    expect(view.regulations[0]).toEqual({ regulation: 'M-E', commit: null, frozen: false })
  })

  it('refuses a plain User with 403', async () => {
    const { app, user } = await install()
    const res = await get(app, PATH, user)
    expect(res.status).toBe(403)
    expect(await json(res)).toEqual({ error: 'Not allowed' })
  })

  it('refuses a logged-out caller with 401', async () => {
    const { app } = await install()
    expect((await get(app, PATH)).status).toBe(401)
  })

  it('makes no outbound request', async () => {
    const { app, admin } = await install()
    const fetch = vi.fn(() => Promise.reject(new Error('no outbound requests')))
    vi.stubGlobal('fetch', fetch)
    expect((await get(app, PATH, admin)).status).toBe(200)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('only reads: it has no write routes', async () => {
    const { app, admin } = await install()
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'] as const) {
      const res = await app.request(PATH, {
        method,
        headers: { origin: 'http://localhost:3000', cookie: admin },
      })
      expect(res.status).toBe(404)
    }
  })
})
