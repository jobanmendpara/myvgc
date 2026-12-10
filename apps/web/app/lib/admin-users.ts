import { FetchError } from 'ofetch'

// The Users section of the Admin page (ADR 38): the Superadmin's list of Users, searched by email
// and loaded a page at a time from `GET /api/admin/users`, with an Admin switch on each.

/** A User as `GET /api/admin/users` gives them to the Superadmin. */
export interface AdminUser {
  id: string
  email: string
  role: 'admin' | 'user'
}

/** The first query key of the list. It is never saved on the device (`device-cache.ts`). */
export const ADMIN_USERS_KEY = 'admin-users'

/** How many Users the API gives at most in one page. */
export const USERS_PAGE_SIZE = 50

/** Where the next page starts, or `undefined` when the last page wasn't full. */
export function nextUsersOffset(pages: readonly { users: readonly AdminUser[] }[]) {
  const last = pages.at(-1)
  if (!last || last.users.length < USERS_PAGE_SIZE) return undefined
  return pages.length * USERS_PAGE_SIZE
}

/** What the Users list says when nothing matches, with the "Admins only" filter on or off. */
export function usersEmptyText({ adminsOnly, search }: { adminsOnly: boolean; search: string }) {
  const who = adminsOnly ? 'Admin' : 'User'
  return search ? `No ${who}'s email contains “${search}”.` : `No other ${who}s yet.`
}

/** Why granting or revoking Admin for `email` failed. */
export function roleChangeFailureMessage(error: unknown, email: string, granting: boolean) {
  const change = granting ? `make ${email} an Admin` : `take Admin from ${email}`
  if (error instanceof FetchError && error.statusCode === 401)
    return `Your session has ended. Log in again to ${change}.`
  if (error instanceof FetchError && error.statusCode === 403)
    return `Only the Superadmin can ${change}.`
  if (error instanceof FetchError && error.statusCode === 404)
    return `${email} no longer has an account.`
  return `Couldn't ${change}. Check your connection and try again.`
}
