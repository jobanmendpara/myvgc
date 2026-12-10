import { FetchError } from 'ofetch'
import { describe, expect, it } from 'vitest'
import {
  type AdminUser,
  USERS_PAGE_SIZE,
  adminSection,
  nextUsersOffset,
  roleChangeFailureMessage,
  usersEmptyText,
} from '../app/lib/admin-users'

const users = (count: number): { users: AdminUser[] } => ({
  users: Array.from({ length: count }, (_, i) => ({
    id: `u${i}`,
    email: `trainer${i}@example.com`,
    role: 'user',
  })),
})

function fetchError(statusCode: number) {
  const error = new FetchError('failed')
  error.statusCode = statusCode
  return error
}

describe("the Superadmin's list of Users", () => {
  it('asks for the next page only after a full one', () => {
    expect(nextUsersOffset([users(USERS_PAGE_SIZE)])).toBe(USERS_PAGE_SIZE)
    expect(nextUsersOffset([users(USERS_PAGE_SIZE), users(USERS_PAGE_SIZE)])).toBe(
      2 * USERS_PAGE_SIZE,
    )
    expect(nextUsersOffset([users(USERS_PAGE_SIZE), users(3)])).toBeUndefined()
    expect(nextUsersOffset([users(0)])).toBeUndefined()
  })

  it('says why a grant or a revoke failed', () => {
    const email = 'misty@example.com'
    expect(roleChangeFailureMessage(fetchError(403), email, true)).toBe(
      'Only the Superadmin can make misty@example.com an Admin.',
    )
    expect(roleChangeFailureMessage(fetchError(404), email, false)).toBe(
      'misty@example.com no longer has an account.',
    )
    expect(roleChangeFailureMessage(fetchError(401), email, false)).toBe(
      'Your session has ended. Log in again to take Admin from misty@example.com.',
    )
    expect(roleChangeFailureMessage(new TypeError('Failed to fetch'), email, true)).toBe(
      "Couldn't make misty@example.com an Admin. Check your connection and try again.",
    )
  })
})

describe("the Admin page's sections", () => {
  it('shows the asked section, and the first one when it is missing, unknown or unavailable', () => {
    expect(adminSection('seasons', false)).toBe('seasons')
    expect(adminSection('users', true)).toBe('users')
    expect(adminSection(undefined, true)).toBe('regulations')
    expect(adminSection('nonsense', true)).toBe('regulations')
    expect(adminSection('users', false)).toBe('regulations')
  })
})

describe('the empty list of Users', () => {
  it('says there are no other Users, or none whose email contains the search', () => {
    expect(usersEmptyText(false, '')).toBe('No other Users yet.')
    expect(usersEmptyText(false, 'ash')).toBe("No User's email contains “ash”.")
  })

  it('names Admins while the filter is on', () => {
    expect(usersEmptyText(true, '')).toBe('No other Admins yet.')
    expect(usersEmptyText(true, 'ash')).toBe("No Admin's email contains “ash”.")
  })
})
