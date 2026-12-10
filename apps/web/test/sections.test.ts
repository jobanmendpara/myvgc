import { describe, expect, it } from 'vitest'
import { pickSection } from '../app/lib/sections'
import { SETTINGS_SECTIONS, settingsSection } from '../app/lib/settings-sections'

describe('the section picker', () => {
  const sections = [{ key: 'a' }, { key: 'b' }] as const

  it('shows the asked section, and the first one when it is missing or unknown', () => {
    expect(pickSection(sections, 'b')).toBe('b')
    expect(pickSection(sections, undefined)).toBe('a')
    expect(pickSection(sections, 'nonsense')).toBe('a')
  })
})

describe("the Settings page's sections", () => {
  it('lists Account, Player details, Your data and Appearance in that order', () => {
    expect(SETTINGS_SECTIONS.map((section) => section.label)).toEqual([
      'Account',
      'Player details',
      'Your data',
      'Appearance',
    ])
  })

  it('shows the section in `?section=`, and Account when it is missing or unknown', () => {
    expect(settingsSection('appearance', '')).toBe('appearance')
    expect(settingsSection('player-details', '')).toBe('player-details')
    expect(settingsSection('your-data', '')).toBe('your-data')
    expect(settingsSection(undefined, '')).toBe('account')
    expect(settingsSection('nonsense', '')).toBe('account')
  })

  it('shows Account for a repeated or bare `?section=`, even with a hash', () => {
    expect(settingsSection(['appearance', 'your-data'], '')).toBe('account')
    expect(settingsSection(['appearance', 'appearance'], '')).toBe('account')
    expect(settingsSection(['appearance', 'your-data'], '#player-details')).toBe('account')
    expect(settingsSection('', '')).toBe('account')
    expect(settingsSection('', '#player-details')).toBe('account')
    expect(settingsSection(null, '#player-details')).toBe('account')
  })

  it('opens an old `#section` link, and lets `?section=` win over it', () => {
    expect(settingsSection(undefined, '#player-details')).toBe('player-details')
    expect(settingsSection(undefined, '#account')).toBe('account')
    expect(settingsSection(undefined, '#your-data')).toBe('your-data')
    expect(settingsSection(undefined, '#appearance')).toBe('appearance')
    expect(settingsSection('appearance', '#player-details')).toBe('appearance')
    expect(settingsSection('nonsense', '#player-details')).toBe('account')
    expect(settingsSection(undefined, '#nonsense')).toBe('account')
  })
})
