// Hidden probe for DEV-461: the `role` filter on GET /api/admin/users.
import { afterEach, describe, expect, it } from 'vitest'
import { setUpSuperadmin } from '../src/superadmin-account'
import { type TestApp, cookieFrom, createTestApp, get, json, me, post, put, signUp } from './app'

let t: TestApp | undefined
afterEach(async () => {
  await t?.client.close()
  t = undefined
})

/** Ash (the first sign-up, an Admin), Misty and Brock, with Brock made an Admin too. */
async function install() {
  t = await createTestApp()
  const admin = await signUp(t.app, 'ash@example.com')
  const misty = await signUp(t.app, 'misty@example.com')
  const brock = await signUp(t.app, 'brock@example.com')
  await setUpSuperadmin(t.auth, 'superadmin password')
  const superadmin = cookieFrom(
    await post(t.app, '/api/auth/sign-in/username', {
      username: 'superadmin',
      password: 'superadmin password',
    }),
  )
  const brockId = (await json(await me(t.app, brock.cookie))).id
  expect(
    (await put(t.app, `/api/admin/users/${brockId}/role`, { role: 'admin' }, superadmin)).status,
  ).toBe(200)
  return { app: t.app, superadmin, admin: admin.cookie, misty: misty.cookie, brockId }
}

const emails = async (res: Response) =>
  (await json(res)).users.map((u: { email: string }) => u.email)

describe('the role filter', () => {
  it('lists only Admins, by email, never the Superadmin', async () => {
    const { app, superadmin } = await install()
    const res = await get(app, '/api/admin/users?role=admin', superadmin)
    expect(res.status).toBe(200)
    expect(await emails(res)).toEqual(['ash@example.com', 'brock@example.com'])
  })

  it('still lists everyone without it', async () => {
    const { app, superadmin } = await install()
    expect(await emails(await get(app, '/api/admin/users', superadmin))).toEqual([
      'ash@example.com',
      'brock@example.com',
      'misty@example.com',
    ])
  })

  it('combines with the search', async () => {
    const { app, superadmin } = await install()
    expect(await emails(await get(app, '/api/admin/users?role=admin&q=BROCK', superadmin))).toEqual(
      ['brock@example.com'],
    )
    expect(await emails(await get(app, '/api/admin/users?role=admin&q=misty', superadmin))).toEqual(
      [],
    )
  })

  it('pages through Admins only', async () => {
    const { app, superadmin } = await install()
    expect(await emails(await get(app, '/api/admin/users?role=admin&limit=1', superadmin))).toEqual(
      ['ash@example.com'],
    )
    expect(
      await emails(await get(app, '/api/admin/users?role=admin&limit=1&offset=1', superadmin)),
    ).toEqual(['brock@example.com'])
  })

  it('drops a revoked Admin', async () => {
    const { app, superadmin, brockId } = await install()
    await put(app, `/api/admin/users/${brockId}/role`, { role: 'user' }, superadmin)
    expect(await emails(await get(app, '/api/admin/users?role=admin', superadmin))).toEqual([
      'ash@example.com',
    ])
  })

  it('refuses a role that is not one', async () => {
    const { app, superadmin } = await install()
    expect((await get(app, '/api/admin/users?role=wizard', superadmin)).status).toBe(400)
  })

  it('stays open only to the Superadmin', async () => {
    const { app, admin, misty } = await install()
    for (const cookie of [admin, misty])
      expect((await get(app, '/api/admin/users?role=admin', cookie)).status).toBe(403)
  })
})
