import { createMiddleware } from 'hono/factory'
import type { AppEnv } from './app'

/**
 * Who may do what beyond their own data (ADRs 38 and 43). A User's `role` is `admin` or `user`, and
 * an Admin may change the install's calendar and read the Game data section, and nothing more. The
 * Superadmin is the one account with the username `superadmin`; it may do whatever an Admin may,
 * and grant and revoke Admin.
 *
 * Better Auth's admin plugin only stores the role and checks for banned Users: its endpoints are
 * closed (see `auth.ts`), so these are the only checks on the role.
 */

export type Role = 'admin' | 'user'

export const SUPERADMIN_USERNAME = 'superadmin'

/**
 * The Superadmin's email. `.invalid` can never be anyone's address, so no sign-up can take it,
 * and the Superadmin signs in by username.
 */
export const SUPERADMIN_EMAIL = 'superadmin@myvgc.invalid'

/** Whether a User, or a row of the `user` table, is the Superadmin. */
export function isSuperadmin(user: { username?: string | null }): boolean {
  return user.username === SUPERADMIN_USERNAME
}

/**
 * Whether a User may do what an Admin may (change the calendar, read the Game data section): an
 * Admin or the Superadmin.
 */
export function isAdmin(user: { role?: string | null; username?: string | null }): boolean {
  return user.role === 'admin' || isSuperadmin(user)
}

const forbidden = { error: 'Not allowed' }

/** Lets in an Admin or the Superadmin, and answers 403 to anyone else. Goes behind the session check. */
export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  if (!isAdmin(c.get('user'))) return c.json(forbidden, 403)
  await next()
})

/** Lets in only the Superadmin, and answers 403 to anyone else. Goes behind the session check. */
export const requireSuperadmin = createMiddleware<AppEnv>(async (c, next) => {
  if (!isSuperadmin(c.get('user'))) return c.json(forbidden, 403)
  await next()
})
