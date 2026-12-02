import type { LastKnownUser } from './device-cache'

/** What the server said when asked who is signed in. */
export type SessionCheck =
  /**
   * `admin` when the User is an Admin or the Superadmin (ADR 38), and `superadmin` when the
   * Superadmin, read from the live session only: neither is kept on the device (DEV-452).
   */
  | { kind: 'signed-in'; user: LastKnownUser; admin: boolean; superadmin: boolean }
  | { kind: 'logged-out' }
  /** No answer: a network error, a timeout, or a server that isn't working. */
  | { kind: 'unreachable' }

/** The session's User, with the role and username Better Auth adds to it. */
export interface SessionUser extends LastKnownUser {
  role?: string | null
  username?: string | null
}

/** The Superadmin's username, the one username there is (ADR 38). */
export const SUPERADMIN_USERNAME = 'superadmin'

/** Whether a session's User is the Superadmin, who alone grants and revokes Admin. */
export const isSuperadmin = (user: SessionUser) => user.username === SUPERADMIN_USERNAME

/** Whether a session's User may edit the calendar: an Admin or the Superadmin, as the API decides. */
export const isAdmin = (user: SessionUser) => user.role === 'admin' || isSuperadmin(user)

/** Reads Better Auth's `getSession` result, or `undefined` when the call threw. */
export function readSessionCheck(
  result: { data: { user: SessionUser } | null; error: unknown } | undefined,
): SessionCheck {
  if (!result || result.error) return { kind: 'unreachable' }
  // A logged-out visitor gets `data: null` with no error.
  if (!result.data) return { kind: 'logged-out' }
  const { id, email, name } = result.data.user
  return {
    kind: 'signed-in',
    user: { id, email, name },
    admin: isAdmin(result.data.user),
    superadmin: isSuperadmin(result.data.user),
  }
}

/** Whom the app opens as. */
export type Start =
  /** `offline` when the server couldn't be reached and the last known User stands in. */
  | { kind: 'user'; user: LastKnownUser; offline: boolean }
  | { kind: 'logged-out' }
  /** The server can't be reached and no User was ever saved on this device. */
  | { kind: 'unreachable' }

/**
 * Decides whom the app opens as (ADR 17). Only a server that can't be reached lets the last
 * known User stand in; an answer of "logged out" always logs out.
 */
export function startAs(check: SessionCheck, lastKnown: LastKnownUser | undefined): Start {
  switch (check.kind) {
    case 'signed-in':
      return { kind: 'user', user: check.user, offline: false }
    case 'logged-out':
      return { kind: 'logged-out' }
    case 'unreachable':
      return lastKnown ? { kind: 'user', user: lastKnown, offline: true } : { kind: 'unreachable' }
  }
}
