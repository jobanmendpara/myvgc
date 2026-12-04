import { readFileSync } from 'node:fs'
import { FROZEN_MODS } from '../scripts/showdown-data.ts'
import { calendar } from './calendar-fixture'
import { describe, expect, it } from 'vitest'
import { REGULATION_MODS } from '../src/calendar'
import { modDexes } from '../src/champions'
import {
  ageDivisionIn,
  currentRegulation,
  regulationChoices,
  regulationOn,
  seasonOf,
} from '../src/schema'

describe('regulationOn', () => {
  it.each([
    ['2026-04-08', 'M-A'],
    ['2026-06-16', 'M-A'],
    ['2026-06-17', 'M-B'],
    ['2026-08-29', 'M-B'],
    ['2026-09-08', 'M-B'],
    ['2026-09-09', 'M-C'],
    ['2026-12-01', 'M-C'],
    ['2026-12-02', 'M-D'],
    ['2027-03-02', 'M-D'],
  ])('%s is in Reg %s', (date, regulation) => {
    expect(regulationOn(calendar, date)).toBe(regulation)
  })

  it('gives the latest Regulation for dates after every known end date', () => {
    expect(regulationOn(calendar, '2027-04-01')).toBe('M-D')
  })

  it('gives the latest Regulation that has started on a day between two periods', () => {
    const withGap = {
      ...calendar,
      regulations: [
        { regulation: 'X', start: '2027-01-01', end: '2027-01-31' },
        { regulation: 'Y', start: '2027-03-01' },
      ],
    }
    expect(regulationOn(withGap, '2027-02-15')).toBe('X')
    expect(regulationOn(withGap, '2027-03-01')).toBe('Y')
    expect(regulationOn(withGap, '2026-12-31')).toBe('X')
  })

  it('gives the first Regulation for dates before Champions came out', () => {
    expect(regulationOn(calendar, '2026-01-15')).toBe('M-A')
  })
})

describe('regulationChoices', () => {
  it('offers the calendar’s Regulations, oldest first', () => {
    expect(regulationChoices(calendar)).toEqual(['M-A', 'M-B', 'M-C', 'M-D'])
    expect(regulationChoices(calendar, 'M-C')).toEqual(['M-A', 'M-B', 'M-C', 'M-D'])
  })

  it('keeps a record’s own Regulation the calendar lacks, last', () => {
    expect(regulationChoices(calendar, 'M-Z')).toEqual(['M-A', 'M-B', 'M-C', 'M-D', 'M-Z'])
  })

  it('offers nothing before the device has a calendar, but the record’s own', () => {
    const none = { regulations: [], seasons: [] }
    expect(regulationChoices(none)).toEqual([])
    expect(regulationChoices(none, 'M-C')).toEqual(['M-C'])
  })
})

describe('currentRegulation', () => {
  it('is the Regulation in force on the given day', () => {
    expect(currentRegulation(calendar, '2026-11-04')).toBe('M-C')
    expect(currentRegulation(calendar, '2026-12-15')).toBe('M-D')
    expect(currentRegulation(calendar, '2026-07-01')).toBe('M-B')
  })
})

describe('seasonOf', () => {
  it('puts Worlds 2026 in the 2026 Season, which only covers Champions', () => {
    expect(seasonOf(calendar, '2026-08-30')).toMatchObject({
      id: '2026',
      name: '2026 Season',
      partial: true,
    })
    expect(seasonOf(calendar, '2026-04-08')?.id).toBe('2026')
  })

  it('starts the 2027 Season the day after Worlds 2026 and leaves it open-ended', () => {
    expect(seasonOf(calendar, '2026-08-31')).toMatchObject({ id: '2027', partial: false })
    expect(seasonOf(calendar, '2027-06-01')?.id).toBe('2027')
  })

  it('has no Season before Champions came out', () => {
    expect(seasonOf(calendar, '2026-04-07')).toBeUndefined()
  })
})

describe('ageDivisionIn', () => {
  const season2027 = calendar.seasons.find((season) => season.id === '2027')!

  // Play! Pokémon's 2027 Season: Juniors born 2015 or later, Seniors 2011 to 2014, Masters 2010
  // or earlier. Only the birth year counts.
  it.each([
    ['2020-06-15', 'Junior'],
    ['2015-01-01', 'Junior'],
    ['2014-12-31', 'Senior'],
    ['2011-01-01', 'Senior'],
    ['2010-12-31', 'Masters'],
    ['1990-03-03', 'Masters'],
  ])('someone born on %s is in %s for the 2027 Season', (dateOfBirth, division) => {
    expect(ageDivisionIn(dateOfBirth, season2027)).toBe(division)
  })

  it('moves the cut-offs on a year each Season', () => {
    const season2026 = calendar.seasons.find((season) => season.id === '2026')!
    expect(ageDivisionIn('2014-12-31', season2026)).toBe('Junior')
    expect(ageDivisionIn('2010-12-31', season2026)).toBe('Senior')
    expect(ageDivisionIn('2009-12-31', season2026)).toBe('Masters')
  })
})

describe('ChampionsMod', () => {
  // The extractor records every mod Showdown has at the commit it was given, extracted or not.
  const showdownMods = JSON.parse(
    readFileSync(new URL('../data/showdown/mods.json', import.meta.url), 'utf8'),
  ) as string[]

  it('keeps no frozen copy under a name Showdown now has', () => {
    expect(
      showdownMods.filter((mod) => mod in FROZEN_MODS),
      'Showdown now has a mod of its own for a Regulation MyVGC holds frozen. Remove its ' +
        'FROZEN_MODS entry (packages/core/scripts/showdown-data.ts) and its JSON, and extract ' +
        'again. Follow docs/wiki/adding-a-regulation.md.',
    ).toEqual([])
  })

  it('lists every Champions mod Showdown has', () => {
    const unknown = showdownMods.filter((mod) => !(mod in modDexes))
    expect(
      unknown,
      'Showdown has a Champions mod that ChampionsMod (packages/core/src/calendar.ts) ' +
        'doesn’t list, so a new Regulation has probably arrived. Follow ' +
        'docs/wiki/adding-a-regulation.md.',
    ).toEqual([])
  })

  // What each Regulation brought into Champions that the one before it lacked, as Showdown's
  // `champions` mod first marked them in. A new Regulation can arrive in `champions` without a
  // new mod for the outgoing one (Showdown did that for M-D on 2026-12-02), so the test above
  // misses it; these markers catch it.
  const BROUGHT_IN: Record<string, { species: string; item: string; move: string }> = {
    'M-D': { species: 'Heatran', item: 'Assault Vest', move: 'Magma Storm' },
  }

  it('holds the data of the Regulation REGULATION_MODS maps to champions', () => {
    const regulations = Object.keys(REGULATION_MODS)
    const mapped = regulations.find((regulation) => REGULATION_MODS[regulation] === 'champions')
    const dex = modDexes.champions
    const inData = (entry: { exists: boolean; isNonstandard?: string | null }) =>
      entry.exists && !entry.isNonstandard
    const found = Object.entries(BROUGHT_IN).flatMap(([regulation, markers]) => {
      const present = [
        inData(dex.species.get(markers.species)),
        inData(dex.items.get(markers.item)),
        inData(dex.moves.get(markers.move)),
      ]
      return present.some(Boolean) ? [regulation] : []
    })
    // The newest Regulation whose markers are in the data, or none if it predates them all.
    const held = found.at(-1)
    const holds = held ? `Reg ${held}’s data` : 'data from before every Regulation listed here'
    expect(
      held,
      `The extracted champions mod holds ${holds}, but REGULATION_MODS ` +
        `(packages/core/src/calendar.ts) maps ${mapped ?? 'no Regulation'} to champions, so ` +
        'its Teams would be judged against the wrong rules. Map the new Regulation to ' +
        'champions, and the outgoing one to its own mod, or to null until Showdown gives it one. ' +
        'Follow docs/wiki/adding-a-regulation.md.',
    ).toBe(mapped !== undefined && mapped in BROUGHT_IN ? mapped : undefined)
  })
})
