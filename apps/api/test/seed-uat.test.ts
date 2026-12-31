import { SUPERADMIN_USERNAME } from '../src/roles'
import { setUpSuperadmin } from '../src/superadmin-account'
import { today } from '@myvgc/core'
import { afterEach, expect, it } from 'vitest'
import { PREVIEW_PASSWORD } from '../scripts/preview-seed'
import { seedPassword, seedUat, uatAddress } from '../scripts/seed-uat'
import { APP_URL, type TestApp, cookieFrom, createTestApp, get, json, post } from './app'

let t: TestApp | undefined
afterEach(async () => {
  await t?.client.close()
  t = undefined
})

const PASSWORD = 'a-long-uat-seed-password'

it('seeds an install with the chosen password and leaves the Superadmin alone', async () => {
  const app = (t = await createTestApp())
  await setUpSuperadmin(app.auth, 'the-superadmins-own-password')

  const pages = await seedUat({
    requester: app.app,
    appUrl: APP_URL,
    password: PASSWORD,
    today: today(),
  })
  expect(pages.length).toBeGreaterThan(5)

  const roles: Record<string, unknown> = {}
  for (const email of ['preview@example.com', 'plain@example.com']) {
    const res = await post(app.app, '/api/auth/sign-in/email', { email, password: PASSWORD })
    expect(res.status, email).toBe(200)
    const { user } = await json(await get(app.app, '/api/auth/get-session', cookieFrom(res)))
    roles[email] = user.role
  }
  expect(roles).toEqual({ 'preview@example.com': 'admin', 'plain@example.com': 'user' })

  // The repo's preview password never works, and the Superadmin's password is the one it had.
  const known = await post(app.app, '/api/auth/sign-in/email', {
    email: 'preview@example.com',
    password: PREVIEW_PASSWORD,
  })
  expect(known.status).not.toBe(200)
  const superadmin = await post(app.app, '/api/auth/sign-in/username', {
    username: SUPERADMIN_USERNAME,
    password: 'the-superadmins-own-password',
  })
  expect(superadmin.status).toBe(200)

  // The seeded User has the data behind each page.
  const login = await post(app.app, '/api/auth/sign-in/email', {
    email: 'preview@example.com',
    password: PASSWORD,
  })
  expect((await get(app.app, '/api/teams', cookieFrom(login))).status).toBe(200)
  const teams = await json(await get(app.app, '/api/teams', cookieFrom(login)))
  expect(teams.teams ?? teams).toHaveLength(3)
})

it('leaves the first account, made before the seed, as the only Admin', async () => {
  const app = (t = await createTestApp())
  const own = { email: 'maintainer@example.com', password: 'the-maintainers-own-password' }
  await post(app.app, '/api/auth/sign-up/email', { ...own, name: 'Maintainer' })

  await seedUat({ requester: app.app, appUrl: APP_URL, password: PASSWORD, today: today() })

  const roles: Record<string, unknown> = {}
  for (const login of [
    own,
    { email: 'preview@example.com', password: PASSWORD },
    { email: 'plain@example.com', password: PASSWORD },
  ]) {
    const res = await post(app.app, '/api/auth/sign-in/email', login)
    const { user } = await json(await get(app.app, '/api/auth/get-session', cookieFrom(res)))
    roles[login.email] = user.role
  }
  expect(roles).toEqual({
    'maintainer@example.com': 'admin',
    'preview@example.com': 'user',
    'plain@example.com': 'user',
  })
})

it('runs once: a second run fails at the first sign-up', async () => {
  const app = (t = await createTestApp())
  const options = { requester: app.app, appUrl: APP_URL, password: PASSWORD, today: today() }
  await seedUat(options)
  await expect(seedUat(options)).rejects.toThrow(/runs once/)
})

it('accepts only a https address whose first label is uat', () => {
  expect(uatAddress('https://uat.myvgc.app').origin).toBe('https://uat.myvgc.app')
  expect(() => uatAddress(undefined)).toThrow(/Give the UAT address/)
  expect(() => uatAddress('uat.myvgc.app')).toThrow(/not an address/)
  expect(() => uatAddress('http://uat.myvgc.app')).toThrow(/https/)
  expect(() => uatAddress('https://myvgc.app')).toThrow(/not a UAT address/)
  expect(() => uatAddress('https://app.uat.myvgc.app')).toThrow(/not a UAT address/)
  expect(() => uatAddress('https://localhost:3000')).toThrow(/not a UAT address/)
})

it('refuses a missing, short or published password', () => {
  expect(() => seedPassword(undefined)).toThrow(/UAT_SEED_PASSWORD/)
  expect(() => seedPassword('short')).toThrow(/at least 12/)
  expect(() => seedPassword(PREVIEW_PASSWORD)).toThrow(/preview password/)
  expect(seedPassword(PASSWORD)).toBe(PASSWORD)
})
