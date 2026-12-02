import { afterEach, describe, expect, it } from 'vitest'
import { requireAdmin, requireSuperadmin } from '../src/roles'
import { setUpSuperadmin } from '../src/superadmin-account'
import { type TestApp, cookieFrom, createTestApp, get, json, me, post, signUp } from './app'

// Every endpoint Better Auth's admin plugin adds, at better-auth 1.7.15.
const ADMIN_PLUGIN_PATHS = [
  'set-role',
  'get-user',
  'create-user',
  'update-user',
  'list-users',
  'list-user-sessions',
  'unban-user',
  'ban-user',
  'impersonate-user',
  'stop-impersonating',
  'revoke-user-session',
  'revoke-user-sessions',
  'remove-user',
  'set-user-password',
  'has-permission',
]

describe('roles', () => {
  let t: TestApp | undefined
  afterEach(async () => {
    await t?.client.close()
    t = undefined
  })

  /** The app with two test routes, one behind each role check. */
  async function appWithRoleRoutes() {
    t = await createTestApp()
    t.app.get('/api/test/admin', requireAdmin, (c) => c.json({ ok: true }))
    t.app.get('/api/test/superadmin', requireSuperadmin, (c) => c.json({ ok: true }))
    const admin = await signUp(t.app, 'ash@example.com')
    const user = await signUp(t.app, 'misty@example.com')
    return { app: t.app, admin: admin.cookie, user: user.cookie }
  }

  it.each(ADMIN_PLUGIN_PATHS)('closes /api/auth/admin/%s, even to an Admin', async (path) => {
    const { app, admin } = await appWithRoleRoutes()
    expect(await (await me(app, admin)).json()).toMatchObject({ role: 'admin' })

    expect((await get(app, `/api/auth/admin/${path}`, admin)).status).toBe(404)
    expect((await post(app, `/api/auth/admin/${path}`, {}, admin)).status).toBe(404)
  })

  it('makes the first sign-up an Admin and the second a plain User, in the session too', async () => {
    const { app, admin, user } = await appWithRoleRoutes()

    expect(await json(await get(app, '/api/auth/get-session', admin))).toMatchObject({
      user: { email: 'ash@example.com', role: 'admin' },
    })
    expect(await json(await get(app, '/api/auth/get-session', user))).toMatchObject({
      user: { email: 'misty@example.com', role: 'user' },
    })
  })

  it("doesn't let a User set their own role", async () => {
    t = await createTestApp()
    await signUp(t.app, 'ash@example.com')
    const signedUp = await post(t.app, '/api/auth/sign-up/email', {
      email: 'misty@example.com',
      password: 'correct horse battery',
      name: 'misty',
      role: 'admin',
    })
    expect(signedUp.status).toBe(400)

    const { cookie } = await signUp(t.app, 'brock@example.com')
    const updated = await post(t.app, '/api/auth/update-user', { role: 'admin' }, cookie)
    expect(updated.status).toBe(400)
    expect(await (await me(t.app, cookie)).json()).toMatchObject({ role: 'user' })
  })

  it('lets an Admin past requireAdmin and gives a plain User 403', async () => {
    const { app, admin, user } = await appWithRoleRoutes()

    expect((await get(app, '/api/test/admin', admin)).status).toBe(200)
    const refused = await get(app, '/api/test/admin', user)
    expect(refused.status).toBe(403)
    expect(await refused.json()).toEqual({ error: 'Not allowed' })
  })

  it('lets only the Superadmin past requireSuperadmin, and it past requireAdmin too', async () => {
    const { app, admin, user } = await appWithRoleRoutes()
    await setUpSuperadmin(t!.auth, 'superadmin password')
    const superadmin = cookieFrom(
      await post(app, '/api/auth/sign-in/username', {
        username: 'superadmin',
        password: 'superadmin password',
      }),
    )

    expect((await get(app, '/api/test/superadmin', admin)).status).toBe(403)
    expect((await get(app, '/api/test/superadmin', user)).status).toBe(403)
    expect((await get(app, '/api/test/superadmin', superadmin)).status).toBe(200)
    expect((await get(app, '/api/test/admin', superadmin)).status).toBe(200)
  })

  it('answers 401, not 403, without a session', async () => {
    const { app } = await appWithRoleRoutes()
    expect((await app.request('/api/test/admin')).status).toBe(401)
  })
})
