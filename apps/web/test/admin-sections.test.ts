import { describe, expect, it } from 'vitest'
import { adminSection } from '../app/lib/admin-sections'

describe("the Admin page's sections", () => {
  it('shows the asked section, and the first one when it is missing, unknown or unavailable', () => {
    expect(adminSection('seasons', false)).toBe('seasons')
    expect(adminSection('users', true)).toBe('users')
    expect(adminSection(undefined, true)).toBe('regulations')
    expect(adminSection('nonsense', true)).toBe('regulations')
    expect(adminSection('users', false)).toBe('regulations')
  })
})
