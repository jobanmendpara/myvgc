import { describe, expect, it } from 'vitest'
import commitDates from '../data/showdown/commit-dates.json' with { type: 'json' }
import commits from '../data/showdown/commits.json' with { type: 'json' }
import { type BalanceCorrection, DATA_VERSION, gameDataView } from '../src'
import { gameDataViewSchema } from '../src/schema'

const NEWEST = `dc399880${'0'.repeat(32)}`
const OLDEST = `a78551b0${'0'.repeat(32)}`
const ORPHAN = `1111111${'0'.repeat(33)}`
const dates = {
  [NEWEST]: '2026-12-10T09:05:06Z',
  [OLDEST]: '2026-11-09T13:43:34Z',
  [ORPHAN]: '2026-10-01T00:00:00Z',
}
// M-B and M-D follow the pinned commit; M-C is frozen at an older one.
const byMod = { championsregmb: NEWEST, championsregmc: OLDEST, champions: NEWEST }
const calendar = ['M-A', 'M-B', 'M-C', 'M-D']
const base = {
  myvgcVersion: '0.3.1',
  corrections: [] as readonly BalanceCorrection[],
  regulations: calendar,
  commits: byMod,
  commitDates: dates,
}

describe('The commit dates', () => {
  it('has a date for every Showdown commit the data came from', () => {
    for (const sha of new Set(Object.values(commits))) {
      expect(commitDates, `a date for ${sha}`).toHaveProperty(sha)
      expect(commitDates[sha as keyof typeof commitDates]).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:]+Z$/)
    }
  })

  it('has no date for a commit the data no longer comes from', () => {
    const used = new Set(Object.values(commits))
    expect(Object.keys(commitDates).filter((sha) => !used.has(sha))).toEqual([])
  })
})

describe('The Game data view', () => {
  it('names the MyVGC version, or null on a build with no release tag', () => {
    expect(gameDataView(base).myvgcVersion).toBe('0.3.1')
    expect(gameDataView({ ...base, myvgcVersion: null }).myvgcVersion).toBeNull()
  })

  it('has the Data version of this build, by default', () => {
    const view = gameDataView({
      myvgcVersion: null,
      corrections: [],
      regulations: calendar,
    })
    expect(view.dataVersion).toBe(DATA_VERSION)
  })

  it('lists every calendar Regulation, newest first, with the commit that serves it', () => {
    const { regulations } = gameDataView(base)
    expect(regulations.map((r) => r.regulation)).toEqual(['M-D', 'M-C', 'M-B', 'M-A'])
    expect(regulations[0]).toEqual({
      regulation: 'M-D',
      commit: {
        sha: NEWEST,
        shortSha: 'dc399880',
        date: '2026-12-10',
        url: `https://github.com/smogon/pokemon-showdown/commit/${NEWEST}`,
      },
      frozen: false,
    })
    expect(regulations[1]).toMatchObject({
      regulation: 'M-C',
      commit: { sha: OLDEST, date: '2026-11-09' },
      frozen: true,
    })
    expect(regulations[2]).toMatchObject({
      regulation: 'M-B',
      commit: { sha: NEWEST },
      frozen: false,
    })
  })

  it('lists a Regulation MyVGC has no rules for, with no commit', () => {
    expect(gameDataView(base).regulations.at(-1)).toEqual({
      regulation: 'M-A',
      commit: null,
      frozen: false,
    })
  })

  it('lists a Regulation an Admin added that no release maps, with no commit', () => {
    const { regulations } = gameDataView({ ...base, regulations: [...calendar, 'M-Z'] })
    expect(regulations[0]).toEqual({ regulation: 'M-Z', commit: null, frozen: false })
  })

  it('lists each distinct commit once, newest first, with the Regulations it serves', () => {
    const { commits: listed } = gameDataView(base)
    expect(listed.map((c) => [c.shortSha, c.frozen, c.regulations])).toEqual([
      ['dc399880', false, ['M-D', 'M-B']],
      ['a78551b0', true, ['M-C']],
    ])
  })

  it('still lists a commit that serves no calendar Regulation', () => {
    const { commits: listed } = gameDataView({
      ...base,
      // The calendar lacks M-C, so nothing is served by the older commit.
      regulations: ['M-A', 'M-B', 'M-D'],
    })
    expect(listed.map((c) => [c.shortSha, c.regulations])).toEqual([
      ['dc399880', ['M-D', 'M-B']],
      ['a78551b0', []],
    ])
  })

  it('lists a commit by date, not by the order of the mods', () => {
    const { commits: listed } = gameDataView({
      ...base,
      commits: { ...byMod, championsregmb: ORPHAN, champions: ORPHAN },
    })
    // The pin, ORPHAN, comes first in the mods but is older than M-C's frozen commit.
    expect(listed.map((c) => c.shortSha)).toEqual(['a78551b0', '11111110'])
  })

  it('names both commits in the Data version while a Regulation is frozen', () => {
    expect(gameDataView(base).dataVersion).toBe('dc399880+a78551b0')
    expect(
      gameDataView({ ...base, commits: { ...byMod, championsregmc: NEWEST } }).dataVersion,
    ).toBe('dc399880')
  })

  it('throws when a commit has no date', () => {
    expect(() => gameDataView({ ...base, commitDates: {} })).toThrow(/No date is recorded/)
  })

  it('has no Balance corrections while there are none', () => {
    expect(gameDataView(base).balanceCorrections).toEqual([])
  })

  it('lists each Balance correction by display name, with its kind, field, from and to', () => {
    const corrections: BalanceCorrection[] = [
      { species: 'incineroar', field: 'spe', from: 60, to: 65 },
      { move: 'rockslide', field: 'chance', from: 30, to: 20 },
      { move: 'firefang', field: 'chance', secondary: 1, from: 10, to: 20 },
      { move: 'protect', field: 'pp', from: 10, to: 8 },
    ]
    const view = gameDataView({ ...base, corrections })
    expect(view.balanceCorrections).toEqual([
      { kind: 'species', name: 'Incineroar', field: 'spe', secondary: null, from: 60, to: 65 },
      { kind: 'move', name: 'Rock Slide', field: 'chance', secondary: null, from: 30, to: 20 },
      { kind: 'move', name: 'Fire Fang', field: 'chance', secondary: 1, from: 10, to: 20 },
      { kind: 'move', name: 'Protect', field: 'pp', secondary: null, from: 10, to: 8 },
    ])
  })

  it('adds the corrections’ hash to the Data version', () => {
    const corrections: BalanceCorrection[] = [
      { move: 'rockslide', field: 'chance', from: 30, to: 20 },
    ]
    expect(gameDataView({ ...base, corrections }).dataVersion).toMatch(
      /^dc399880\+a78551b0\+[0-9a-f]{8}$/,
    )
  })

  it('fits the schema the web app reads it with', () => {
    const view = gameDataView({
      ...base,
      corrections: [{ species: 'incineroar', field: 'spe', from: 60, to: 65 }],
    })
    expect(gameDataViewSchema.parse(view)).toEqual(view)
  })

  it('takes only a base stat or a correctable move field as a correction’s field', () => {
    const view = gameDataView(base)
    const correction = { kind: 'move', name: 'Protect', secondary: null, from: 10, to: 8 }
    const parse = (field: string) =>
      gameDataViewSchema.safeParse({ ...view, balanceCorrections: [{ ...correction, field }] })
    expect(parse('pp').success).toBe(true)
    expect(parse('type').success).toBe(false)
  })
})
