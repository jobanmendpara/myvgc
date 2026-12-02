import type { Auth } from './auth'
import { SUPERADMIN_EMAIL, SUPERADMIN_USERNAME } from './roles'

export type SuperadminResult = 'created' | 'reset'

/**
 * Creates the Superadmin with `password`, or, if it exists, sets its password to `password` and
 * logs it out everywhere (ADR 38). It never touches another User. It runs server-side, past
 * Better Auth's HTTP checks, so `ALLOW_SIGNUPS=false` doesn't stop it, and the Superadmin never
 * becomes the first-account Admin (see `createAuth`). The `superadmin` command calls it.
 */
export async function setUpSuperadmin(auth: Auth, password: string): Promise<SuperadminResult> {
  const ctx = await auth.$context
  const { minPasswordLength, maxPasswordLength } = ctx.password.config
  if (password.length < minPasswordLength) {
    throw new Error(`The password needs at least ${minPasswordLength} characters.`)
  }
  if (password.length > maxPasswordLength) {
    throw new Error(`The password can have at most ${maxPasswordLength} characters.`)
  }
  const hash = await ctx.password.hash(password)

  const existing = await ctx.adapter.findOne<{ id: string }>({
    model: 'user',
    where: [{ field: 'username', value: SUPERADMIN_USERNAME }],
  })
  if (existing) {
    const account = await ctx.internalAdapter.findCredentialAccount(existing.id)
    if (account) await ctx.internalAdapter.updatePassword(existing.id, hash)
    else await linkPassword(existing.id)
    await ctx.internalAdapter.deleteUserSessions(existing.id)
    return 'reset'
  }

  const user = await ctx.internalAdapter.createUser(
    {
      email: SUPERADMIN_EMAIL,
      name: 'Superadmin',
      username: SUPERADMIN_USERNAME,
      emailVerified: true,
    },
    { method: 'superadmin-command' },
  )
  await linkPassword(user.id)
  return 'created'

  async function linkPassword(userId: string) {
    await ctx.internalAdapter.linkAccount({
      userId,
      providerId: 'credential',
      accountId: userId,
      password: hash,
    })
  }
}
