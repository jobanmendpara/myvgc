import { createMiddleware } from 'hono/factory'
import type { AppEnv } from './app'

/**
 * Who may do what beyond their own data (ADR 38). A User's `role` is `admin` or `user`, and an
 * Admin may change the install's calendar and nothing more. The Superadmin is the one account
 * with the username `superadmin`; it may do whatever an Admin may, and grant and revoke Admin.
 *
 * Better Auth's admin plugin only stores the role and checks for banned Users: its endpoints are
 * closed (see `auth.ts`), so these are the only checks on the role.
 */

export type Role = 'admin' | 'user'

export const SUPERADMIN_USERNAME = 'superadmin'

/**
 * Whether a User, or a row of the `user` table, is the Superadmin. Until the username plugin is
 * on, no User has a username, so nobody is.
 */
export function isSuperadmin(user: object): boolean {
  return 'username' in user && user.username === SUPERADMIN_USERNAME
}

/** Whether a User may change the install's calendar: an Admin or the Superadmin. */
export function isAdmin(user: { role?: string | null }): boolean {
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
