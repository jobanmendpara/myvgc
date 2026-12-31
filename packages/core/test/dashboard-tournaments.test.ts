import { describe, expect, it } from 'vitest'
import { type AppliedFilters, filterTournaments, sortTournaments } from '../src/dashboard'

const tournament = (
  name: string,
  startDate: string,
  extra: Partial<{
    placement: number | null
    regulation: string
    eventTier: 'local' | 'regional'
    online: boolean
  }> = {},
) => ({
  name,
  startDate,
  placement: null,
  regulation: 'M-B',
  eventTier: 'local' as const,
  online: false,
  ...extra,
})

const EVERY: AppliedFilters = {
  regulation: 'all',
  season: null,
  from: null,
  to: null,
  eventTier: [],
  setting: null,
}

const names = (list: { name: string }[]) => list.map((t) => t.name)

describe('filterTournaments', () => {
  const list = [
    tournament('A', '2026-05-01'),
    tournament('B', '2026-06-01', { regulation: 'M-C', eventTier: 'regional' }),
    tournament('C', '2026-07-01', { online: true }),
  ]

  it('keeps everything with no filter', () => {
    expect(names(filterTournaments(list, EVERY))).toEqual(['A', 'B', 'C'])
  })

  it.each([
    [{ regulation: 'M-C' }, ['B']],
    [{ from: '2026-06-01' }, ['B', 'C']],
    [{ to: '2026-06-01' }, ['A', 'B']],
    [{ eventTier: ['local' as const] }, ['A', 'C']],
    [{ setting: 'online' as const }, ['C']],
    [{ setting: 'in-person' as const }, ['A', 'B']],
  ])('filters by %o', (filters, kept) => {
    expect(names(filterTournaments(list, { ...EVERY, ...filters }))).toEqual(kept)
  })
})

describe('sortTournaments', () => {
  const list = [
    tournament('Beta', '2026-05-01', { placement: 9 }),
    tournament('Alpha', '2026-07-01'),
    tournament('Gamma', '2026-06-01', { placement: 1 }),
  ]

  it('orders by date and by name, either way', () => {
    expect(names(sortTournaments(list, 'date', 'desc'))).toEqual(['Alpha', 'Gamma', 'Beta'])
    expect(names(sortTournaments(list, 'date', 'asc'))).toEqual(['Beta', 'Gamma', 'Alpha'])
    expect(names(sortTournaments(list, 'name', 'asc'))).toEqual(['Alpha', 'Beta', 'Gamma'])
    expect(names(sortTournaments(list, 'name', 'desc'))).toEqual(['Gamma', 'Beta', 'Alpha'])
  })

  it('keeps Tournaments without a Placement last either way', () => {
    expect(names(sortTournaments(list, 'placement', 'asc'))).toEqual(['Gamma', 'Beta', 'Alpha'])
    expect(names(sortTournaments(list, 'placement', 'desc'))).toEqual(['Beta', 'Gamma', 'Alpha'])
  })
})
