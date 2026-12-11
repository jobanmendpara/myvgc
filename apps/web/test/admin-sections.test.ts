import { describe, expect, it } from 'vitest'
import { adminSection, availableAdminSections } from '../app/lib/admin-sections'

describe("the Admin page's sections", () => {
  it('shows the asked section, and the first one when it is missing, unknown or unavailable', () => {
    expect(adminSection('seasons', false)).toBe('seasons')
    expect(adminSection('users', true)).toBe('users')
    expect(adminSection(undefined, true)).toBe('regulations')
    expect(adminSection('nonsense', true)).toBe('regulations')
    expect(adminSection('users', false)).toBe('regulations')
  })

  it('offers Game data to every Admin, and Users to the Superadmin only', () => {
    expect(availableAdminSections(false).map((section) => section.key)).toEqual([
      'regulations',
      'seasons',
      'game-data',
    ])
    expect(availableAdminSections(true).map((section) => section.key)).toEqual([
      'regulations',
      'seasons',
      'game-data',
      'users',
    ])
    expect(adminSection('game-data', false)).toBe('game-data')
  })
})
