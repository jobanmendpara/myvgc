import { describe, expect, it } from 'vitest'
import {
  regulationDeleteProblem,
  regulationEditProblems,
  regulationEditSchema,
  seasonEditProblems,
  seasonEditSchema,
  seasonFromEdit,
} from '../src/schema'
import { calendar } from './calendar-fixture'

const regulation = (input: object) => regulationEditSchema.parse(input)
const season = (input: object) => seasonEditSchema.parse(input)

describe('a Regulation an Admin adds or changes', () => {
  it('trims its name, and refuses an empty name or “all”', () => {
    expect(regulation({ name: '  M-E ', start: '2027-03-03' }).name).toBe('M-E')
    expect(regulationEditSchema.safeParse({ name: '  ', start: '2027-03-03' }).success).toBe(false)
    for (const name of ['all', 'ALL', ' All ']) {
      const result = regulationEditSchema.safeParse({ name, start: '2027-03-03' })
      expect(result.error?.issues[0]?.message).toBe('A Regulation can’t be called “all”.')
    }
  })

  it('may leave out its end, meaning until the next one starts', () => {
    expect(regulation({ name: 'M-E', start: '2027-03-03' }).end).toBeUndefined()
    expect(regulation({ name: 'M-E', start: '2027-03-03', end: null }).end).toBeUndefined()
    expect(
      regulationEditProblems(calendar, regulation({ name: 'M-E', start: '2027-03-03' })),
    ).toEqual([])
  })

  it('may leave a gap before or after it', () => {
    const edit = regulation({ name: 'M-E', start: '2027-05-01', end: '2027-06-30' })
    expect(regulationEditProblems(calendar, edit)).toEqual([])
  })

  it('refuses an end before its start', () => {
    const edit = regulation({ name: 'M-E', start: '2027-05-01', end: '2027-04-30' })
    expect(regulationEditProblems(calendar, edit)).toEqual([
      { field: 'end', message: 'The end can’t come before the start.' },
    ])
    const oneDay = regulation({ name: 'M-E', start: '2027-05-01', end: '2027-05-01' })
    expect(regulationEditProblems(calendar, oneDay)).toEqual([])
  })

  it('refuses a start another Regulation has', () => {
    const edit = regulation({ name: 'M-E', start: '2026-12-02' })
    expect(regulationEditProblems(calendar, edit)).toEqual([
      { field: 'start', message: 'M-D starts on that day too.' },
    ])
  })

  it('refuses an overlap, naming the other Regulation', () => {
    const intoPrevious = regulation({ name: 'M-E', start: '2027-03-01' })
    expect(regulationEditProblems(calendar, intoPrevious)).toEqual([
      { field: 'start', message: 'This overlaps M-D, which runs until 2027-03-02.' },
    ])
    const intoNext = regulation({ name: 'M-0', start: '2026-01-01', end: '2026-04-08' })
    expect(regulationEditProblems(calendar, intoNext)).toEqual([
      { field: 'end', message: 'This overlaps M-A, which starts on 2026-04-08.' },
    ])
  })

  it('lets a Regulation change its own dates and name, but not take another’s name', () => {
    const longer = regulation({ name: 'M-D', start: '2026-12-02', end: '2027-04-01' })
    expect(regulationEditProblems(calendar, longer, 'M-D')).toEqual([])
    const renamed = regulation({ name: 'M-D2', start: '2026-12-02', end: '2027-03-02' })
    expect(regulationEditProblems(calendar, renamed, 'M-D')).toEqual([])
    const taken = regulation({ name: 'M-C', start: '2026-12-02', end: '2027-03-02' })
    expect(regulationEditProblems(calendar, taken, 'M-D')).toEqual([
      { field: 'name', message: 'There is already a Regulation called M-C.', taken: true },
    ])
    // An end can't run into the next Regulation once the change is made.
    const intoNext = regulation({ name: 'M-C', start: '2026-09-09', end: '2026-12-02' })
    expect(regulationEditProblems(calendar, intoNext, 'M-C')).toEqual([
      { field: 'end', message: 'This overlaps M-D, which starts on 2026-12-02.' },
    ])
  })
})

describe('deleting a Regulation', () => {
  it('is allowed only while nothing uses it', () => {
    expect(regulationDeleteProblem(calendar, 'M-A', { teams: 0, tournaments: 0 })).toBeUndefined()
    expect(regulationDeleteProblem(calendar, 'M-A', { teams: 3, tournaments: 2 })).toBe(
      'Used by 3 Teams and 2 Tournaments.',
    )
    expect(regulationDeleteProblem(calendar, 'M-A', { teams: 1, tournaments: 0 })).toBe(
      'Used by 1 Team.',
    )
    expect(regulationDeleteProblem(calendar, 'M-A', { teams: 0, tournaments: 1 })).toBe(
      'Used by 1 Tournament.',
    )
  })

  it('refuses the last Regulation', () => {
    const one = { ...calendar, regulations: [{ regulation: 'M-A', start: '2026-04-08' }] }
    expect(regulationDeleteProblem(one, 'M-A', { teams: 0, tournaments: 0 })).toBe(
      'The calendar needs at least one Regulation.',
    )
  })
})

describe('a Season an Admin adds or changes', () => {
  it('takes the year it ends in as its id, and names itself after it', () => {
    expect(seasonFromEdit(season({ year: 2028, start: '2027-08-30' }))).toEqual({
      id: '2028',
      name: '2028 Season',
      start: '2027-08-30',
      partial: false,
    })
  })

  it('needs a real year', () => {
    for (const year of [27, 2027.5, 10000, '2028', null]) {
      expect(seasonEditSchema.safeParse({ year, start: '2027-08-30' }).success).toBe(false)
    }
  })

  it('refuses a year another Season has', () => {
    expect(seasonEditProblems(calendar, season({ year: 2027, start: '2027-08-30' }))).toEqual([
      { field: 'year', message: 'There is already a Season ending in 2027.', taken: true },
    ])
    // A Season keeps its own year when changed.
    const changed = season({ year: 2027, start: '2026-08-31', end: '2027-08-29' })
    expect(seasonEditProblems(calendar, changed, '2027')).toEqual([])
  })

  it('follows the Regulations’ overlap, missing-end and gap rules', () => {
    // 2027 has no end, so it runs until 2028 starts.
    expect(seasonEditProblems(calendar, season({ year: 2028, start: '2027-08-30' }))).toEqual([])
    expect(
      seasonEditProblems(calendar, season({ year: 2025, start: '2025-01-01', end: '2025-12-31' })),
    ).toEqual([])
    expect(
      seasonEditProblems(calendar, season({ year: 2025, start: '2025-01-01', end: '2026-05-01' })),
    ).toEqual([{ field: 'end', message: 'This overlaps 2026 Season, which starts on 2026-04-08.' }])
    expect(seasonEditProblems(calendar, season({ year: 2028, start: '2026-08-31' }))).toEqual([
      { field: 'start', message: '2027 Season starts on that day too.' },
    ])
    expect(
      seasonEditProblems(calendar, season({ year: 2025, start: '2026-08-01', end: '2026-08-15' })),
    ).toEqual([
      { field: 'start', message: 'This overlaps 2026 Season, which runs until 2026-08-30.' },
    ])
  })
})
