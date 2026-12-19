import { today } from '@myvgc/core/schema'
import { describe, expect, it } from 'vitest'
import {
  blankTournament,
  defaultRegulation,
  followedRegulation,
  formToBody,
} from '../app/lib/tournament-form'

const calendar = {
  regulations: [
    { regulation: 'M-C', start: '2026-09-09', end: '2026-12-01' },
    { regulation: 'M-D', start: '2026-12-02' },
  ],
  seasons: [],
}
const none = { regulations: [], seasons: [] }

describe('A new Tournament’s Regulation', () => {
  it('is the one in force on its date, on the calendar the device last had', () => {
    expect(defaultRegulation(calendar, '2026-11-04')).toBe('M-C')
    expect(defaultRegulation(calendar, '2026-12-15')).toBe('M-D')
    expect(blankTournament(calendar).regulation).toBe(defaultRegulation(calendar, today()))
  })

  it('is blank before the device has ever had the calendar, and sent without one', () => {
    const blank = blankTournament(none)
    expect(blank.regulation).toBe('')
    const result = formToBody({ ...blank, name: 'Vancouver Locals' })
    expect(result.ok && 'regulation' in result.body && result.body.regulation).toBeFalsy()
  })

  it('fills in from a calendar that reaches the open form, for its start date (MYVGC-717)', () => {
    const blank = blankTournament(none)
    expect(followedRegulation(calendar, '2026-11-04')).toBe('M-C')
    expect(followedRegulation(calendar, blank.startDate)).toBe(defaultRegulation(calendar, today()))
    // Still blank while the device has no calendar, and nothing to follow while the date is cleared.
    expect(followedRegulation(none, '2026-11-04')).toBe('')
    expect(followedRegulation(calendar, '')).toBeUndefined()
  })

  it('is sent as chosen otherwise', () => {
    const result = formToBody({ ...blankTournament(calendar), name: 'Vancouver Locals' })
    expect(result).toMatchObject({ ok: true, body: { regulation: expect.stringMatching(/^M-/) } })
  })
})
