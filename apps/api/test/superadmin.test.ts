import { afterEach, describe, expect, it } from 'vitest'
import { setUpSuperadmin } from '../src/superadmin-account'
import { type TestApp, cookieFrom, createTestApp, get, json, me, post, put, signUp } from './app'

const SUPERADMIN_PASSWORD = 'superadmin password'

let t: TestApp | undefined
afterEach(async () => {
  await t?.client.close()
  t = undefined
})

function signInByUsername(app: TestApp['app'], username: string, password: string) {
  return post(app, '/api/auth/sign-in/username', { username, password })
}

/** An install with an Admin, a plain User and the Superadmin, each logged in. */
async function install() {
  t = await createTestApp()
  const admin = await signUp(t.app, 'ash@example.com')
  const user = await signUp(t.app, 'misty@example.com')
  await setUpSuperadmin(t.auth, SUPERADMIN_PASSWORD)
  const superadmin = cookieFrom(await signInByUsername(t.app, 'superadmin', SUPERADMIN_PASSWORD))
  const misty = await json(await me(t.app, user.cookie))
  return { app: t.app, admin: admin.cookie, user: user.cookie, superadmin, mistyId: misty.id }
}

describe('the Superadmin account', () => {
  it("can't be signed up, or taken, over HTTP", async () => {
    t = await createTestApp()
    const signUpAs = (body: object) =>
      post(t!.app, '/api/auth/sign-up/email', {
        email: 'mallory@example.com',
        password: 'correct horse battery',
        name: 'mallory',
        ...body,
      })

    expect((await signUpAs({ username: 'superadmin' })).status).toBe(400)
    expect((await signUpAs({ username: 'SuperAdmin' })).status).toBe(400)
    expect((await signUpAs({ displayUsername: 'superadmin' })).status).toBe(400)
    expect((await signUpAs({ username: 'mallory' })).status).toBe(400)

    // Signed up without one, a User can't give themselves a username either.
    const { cookie } = await signUp(t.app, 'brock@example.com')
    expect(
      (await post(t.app, '/api/auth/update-user', { username: 'superadmin' }, cookie)).status,
    ).toBe(400)
    expect(await json(await get(t.app, '/api/auth/get-session', cookie))).toMatchObject({
      user: { email: 'brock@example.com', username: null },
    })

    // Nobody can ask which usernames exist.
    const available = await post(t.app, '/api/auth/is-username-available', {
      username: 'superadmin',
    })
    expect(available.status).toBe(404)
  })

  it('signs in by username, and is neither an Admin by role nor the first account', async () => {
    t = await createTestApp()
    // Set up on an empty install, before anyone signs up.
    expect(await setUpSuperadmin(t.auth, SUPERADMIN_PASSWORD)).toBe('created')

    const login = await signInByUsername(t.app, 'superadmin', SUPERADMIN_PASSWORD)
    expect(login.status).toBe(200)
    expect(await json(await get(t.app, '/api/auth/get-session', cookieFrom(login)))).toMatchObject({
      user: { username: 'superadmin', email: 'superadmin@myvgc.invalid', role: 'user' },
    })

    // The first real sign-up is still the install's first-account Admin.
    const first = await signUp(t.app, 'ash@example.com')
    expect(await json(await me(t.app, first.cookie))).toMatchObject({ role: 'admin' })
    const second = await signUp(t.app, 'misty@example.com')
    expect(await json(await me(t.app, second.cookie))).toMatchObject({ role: 'user' })
  })

  it('gives one login error for a wrong username and for one that could never be one', async () => {
    t = await createTestApp()
    await setUpSuperadmin(t.auth, SUPERADMIN_PASSWORD)

    // A mistyped email without its "@" is read as a username.
    const attempts = ['ash', 'ash ketchum', 'ash.example,com', 'as', 'a'.repeat(31)]
    for (const username of attempts) {
      const res = await signInByUsername(t.app, username, SUPERADMIN_PASSWORD)
      expect(res.ok, username).toBe(false)
      expect(await json(res), username).toMatchObject({
        message: 'Invalid email, username or password',
      })
    }
    const wrongPassword = await signInByUsername(t.app, 'superadmin', 'not the password')
    expect(await json(wrongPassword)).toMatchObject({
      message: 'Invalid email, username or password',
    })
  })

  it('is set up even with sign-ups off, and leaves the first account to a real sign-up', async () => {
    t = await createTestApp({ allowSignups: false })
    expect(await setUpSuperadmin(t.auth, SUPERADMIN_PASSWORD)).toBe('created')

    const first = await signUp(t.app, 'ash@example.com')
    expect(first.res.status).toBe(200)
    expect(await json(await me(t.app, first.cookie))).toMatchObject({ role: 'admin' })
    expect((await signUp(t.app, 'misty@example.com')).res.status).toBe(403)
  })

  it("resets only the Superadmin's password, and logs it out", async () => {
    t = await createTestApp()
    const ash = await signUp(t.app, 'ash@example.com', 'ash password 1')
    await setUpSuperadmin(t.auth, SUPERADMIN_PASSWORD)
    const before = cookieFrom(await signInByUsername(t.app, 'superadmin', SUPERADMIN_PASSWORD))

    expect(await setUpSuperadmin(t.auth, 'a brand new password')).toBe('reset')

    expect((await signInByUsername(t.app, 'superadmin', SUPERADMIN_PASSWORD)).status).toBe(401)
    expect((await signInByUsername(t.app, 'superadmin', 'a brand new password')).status).toBe(200)
    expect((await me(t.app, before)).status).toBe(401)
    // Other Users are untouched.
    expect((await me(t.app, ash.cookie)).status).toBe(200)
    const ashLogin = await post(t.app, '/api/auth/sign-in/email', {
      email: 'ash@example.com',
      password: 'ash password 1',
    })
    expect(ashLogin.status).toBe(200)
  })

  it('refuses a password Better Auth would refuse', async () => {
    t = await createTestApp()
    await expect(setUpSuperadmin(t.auth, 'short')).rejects.toThrow(/at least 8 characters/)
    expect((await signInByUsername(t.app, 'superadmin', 'short')).status).toBe(401)
  })
})

describe('granting and revoking Admin', () => {
  it('is open only to the Superadmin', async () => {
    const { app, admin, user, mistyId } = await install()

    for (const cookie of [admin, user]) {
      const list = await get(app, '/api/admin/users', cookie)
      expect(list.status).toBe(403)
      expect(await list.json()).toEqual({ error: 'Not allowed' })
      expect(
        (await put(app, `/api/admin/users/${mistyId}/role`, { role: 'admin' }, cookie)).status,
      ).toBe(403)
    }
    expect(await json(await me(app, user))).toMatchObject({ role: 'user' })
    expect((await app.request('/api/admin/users')).status).toBe(401)
  })

  it('lists the Users other than the Superadmin, searched by email', async () => {
    const { app, superadmin } = await install()

    const all = await json(await get(app, '/api/admin/users', superadmin))
    expect(all.users).toEqual([
      { id: expect.any(String), email: 'ash@example.com', role: 'admin' },
      { id: expect.any(String), email: 'misty@example.com', role: 'user' },
    ])

    const found = await json(await get(app, '/api/admin/users?q=MIST', superadmin))
    expect(found.users.map((u: { email: string }) => u.email)).toEqual(['misty@example.com'])
    // `%` and `_` match only themselves.
    expect((await json(await get(app, '/api/admin/users?q=%25', superadmin))).users).toEqual([])
    expect((await json(await get(app, '/api/admin/users?q=superadmin', superadmin))).users).toEqual(
      [],
    )
    const one = await json(await get(app, '/api/admin/users?limit=1', superadmin))
    expect(one.users).toHaveLength(1)
    expect((await get(app, '/api/admin/users?limit=51', superadmin)).status).toBe(400)

    // The next page starts where the last one ended.
    const next = await json(await get(app, '/api/admin/users?limit=1&offset=1', superadmin))
    expect(next.users.map((u: { email: string }) => u.email)).toEqual(['misty@example.com'])
    expect((await json(await get(app, '/api/admin/users?offset=2', superadmin))).users).toEqual([])
    expect((await get(app, '/api/admin/users?offset=-1', superadmin)).status).toBe(400)
  })

  it('lists only the Admins when asked for role=admin, never the Superadmin', async () => {
    const { app, superadmin } = await install()

    const admins = await json(await get(app, '/api/admin/users?role=admin', superadmin))
    expect(admins.users).toEqual([
      { id: expect.any(String), email: 'ash@example.com', role: 'admin' },
    ])
  })

  it('combines role=admin with the search and pages the filtered list', async () => {
    const { app, superadmin, mistyId } = await install()
    await put(app, `/api/admin/users/${mistyId}/role`, { role: 'admin' }, superadmin)
    const emails = (body: { users: { email: string }[] }) => body.users.map((u) => u.email)

    const both = await json(await get(app, '/api/admin/users?role=admin', superadmin))
    expect(emails(both)).toEqual(['ash@example.com', 'misty@example.com'])

    const found = await json(await get(app, '/api/admin/users?role=admin&q=MIST', superadmin))
    expect(emails(found)).toEqual(['misty@example.com'])
    // The search narrows the Admins; a User who matches but isn't an Admin stays out.
    await put(app, `/api/admin/users/${mistyId}/role`, { role: 'user' }, superadmin)
    const none = await json(await get(app, '/api/admin/users?role=admin&q=MIST', superadmin))
    expect(none.users).toEqual([])
    await put(app, `/api/admin/users/${mistyId}/role`, { role: 'admin' }, superadmin)

    const first = await json(await get(app, '/api/admin/users?role=admin&limit=1', superadmin))
    expect(emails(first)).toEqual(['ash@example.com'])
    const next = await json(
      await get(app, '/api/admin/users?role=admin&limit=1&offset=1', superadmin),
    )
    expect(emails(next)).toEqual(['misty@example.com'])
    const past = await json(
      await get(app, '/api/admin/users?role=admin&limit=1&offset=2', superadmin),
    )
    expect(past.users).toEqual([])
  })

  it('refuses a role other than admin', async () => {
    const { app, superadmin } = await install()

    for (const role of ['user', 'owner', '']) {
      const res = await get(app, `/api/admin/users?role=${role}`, superadmin)
      expect(res.status).toBe(400)
    }
  })

  it('keeps the role filter closed to everyone but the Superadmin', async () => {
    const { app, admin, user } = await install()

    expect((await get(app, '/api/admin/users?role=admin', admin)).status).toBe(403)
    expect((await get(app, '/api/admin/users?role=admin', user)).status).toBe(403)
    expect((await app.request('/api/admin/users?role=admin')).status).toBe(401)
  })

  it('tells the Superadmin apart on /api/me by its username', async () => {
    const { app, superadmin, user } = await install()

    expect(await json(await me(app, superadmin))).toMatchObject({
      username: 'superadmin',
      role: 'user',
    })
    expect(await json(await me(app, user))).toMatchObject({ username: null })
  })

  it('lets the Superadmin grant and revoke Admin, but not change its own row', async () => {
    const { app, superadmin, user, mistyId } = await install()

    const granted = await put(
      app,
      `/api/admin/users/${mistyId}/role`,
      { role: 'admin' },
      superadmin,
    )
    expect(granted.status).toBe(200)
    expect(await granted.json()).toEqual({ id: mistyId, email: 'misty@example.com', role: 'admin' })
    // The User's own session sees it at once.
    expect(await json(await me(app, user))).toMatchObject({ role: 'admin' })

    const revoked = await put(app, `/api/admin/users/${mistyId}/role`, { role: 'user' }, superadmin)
    expect(await revoked.json()).toMatchObject({ role: 'user' })
    expect(await json(await me(app, user))).toMatchObject({ role: 'user' })

    const self = await json(await me(app, superadmin))
    const own = await put(app, `/api/admin/users/${self.id}/role`, { role: 'admin' }, superadmin)
    expect(own.status).toBe(403)
    expect(await json(await me(app, superadmin))).toMatchObject({ role: 'user' })

    expect(
      (await put(app, '/api/admin/users/nobody/role', { role: 'admin' }, superadmin)).status,
    ).toBe(404)
    const bad = await put(app, `/api/admin/users/${mistyId}/role`, { role: 'owner' }, superadmin)
    expect(bad.status).toBe(400)
  })
})
