import { describe, expect, it } from 'vitest'
import { type PokemonBuild, type BaseStats, defaultTournamentTeamName, sameBuilds } from '../src'

// Made-up base stats, so the tests don't depend on the Champions data. HP 100 and Speed 100 make
// the lowered-stat rounding easy to see: a Stat Alignment that lowers Speed rounds down, so two
// Stat Points values can give one stat value.
const BASE: BaseStats = { hp: 100, atk: 100, def: 100, spa: 100, spd: 100, spe: 100 }
const baseStatsOf = (species: string) => (species === 'unknownmon' ? undefined : BASE)

const points = (more: Partial<PokemonBuild['statPoints']> = {}) => ({
  hp: 0,
  atk: 0,
  def: 0,
  spa: 0,
  spd: 0,
  spe: 0,
  ...more,
})

const build = (species: string, more: Partial<PokemonBuild> = {}): PokemonBuild => ({
  species,
  ability: 'intimidate',
  item: 'sitrusberry',
  nature: 'adamant',
  moves: ['fakeout', 'flareblitz', 'knockoff', 'protect'],
  statPoints: points({ hp: 32, atk: 32, spe: 2 }),
  ...more,
})

const team = () => [build('incineroar'), build('garchomp', { item: 'lifeorb' })]
const same = (a: PokemonBuild[], b: PokemonBuild[]) => sameBuilds(a, b, baseStatsOf)

describe('sameBuilds', () => {
  it('is the same for identical lists', () => {
    expect(same(team(), team())).toBe(true)
  })

  it('is the same when the builds are in another order', () => {
    expect(same(team(), team().reverse())).toBe(true)
  })

  it('is the same when moves are in another order', () => {
    const other = team()
    other[0] = build('incineroar', { moves: ['protect', 'knockoff', 'flareblitz', 'fakeout'] })
    expect(same(team(), other)).toBe(true)
  })

  it('ignores nickname and gender, which a Teamsheet does not carry', () => {
    const other = team()
    other[0] = build('incineroar', { nickname: 'Inci', gender: 'M' })
    expect(same(team(), other)).toBe(true)
  })

  it.each([
    ['species', build('incineroar'), build('garchomp')],
    ['form', build('rotom'), build('rotomwash')],
    ['ability', build('incineroar'), build('incineroar', { ability: 'blaze' })],
    ['held item', build('incineroar'), build('incineroar', { item: 'choicescarf' })],
    [
      'move',
      build('incineroar'),
      build('incineroar', { moves: ['fakeout', 'flareblitz', 'knockoff', 'uturn'] }),
    ],
    [
      'number of moves',
      build('incineroar'),
      build('incineroar', { moves: ['fakeout', 'flareblitz', 'knockoff'] }),
    ],
    ['Stat Alignment', build('incineroar'), build('incineroar', { nature: 'jolly' })],
    [
      'stat value',
      build('incineroar'),
      build('incineroar', { statPoints: points({ hp: 32, atk: 31, spe: 2 }) }),
    ],
  ])('is different when the %s differs', (_name, a, b) => {
    expect(same([a], [b])).toBe(false)
  })

  it('is different when a build is missing or added', () => {
    expect(same(team(), team().slice(0, 1))).toBe(false)
    expect(same(team().slice(0, 1), team())).toBe(false)
    expect(same([], team())).toBe(false)
  })

  it('is different when the same species is brought twice in one list only', () => {
    const doubled = [build('incineroar'), build('incineroar')]
    expect(same(doubled, [build('incineroar'), build('garchomp')])).toBe(false)
    expect(same(doubled, [build('incineroar'), build('incineroar')])).toBe(true)
  })

  it('is the same when Stat Points differ but give identical stat values', () => {
    // A lowered stat rounds down: with 100 base, (100 + 20 + sp) * 0.9 floors to 108 for both
    // 0 and 1 Stat Points.
    const a = [build('incineroar', { nature: 'adamant', statPoints: points({ spa: 0 }) })]
    const b = [build('incineroar', { nature: 'adamant', statPoints: points({ spa: 1 }) })]
    expect(same(a, b)).toBe(true)
    const c = [build('incineroar', { nature: 'adamant', statPoints: points({ spa: 2 }) })]
    expect(same(a, c)).toBe(false)
  })

  it('compares Stat Points directly for a species with no base stats', () => {
    const a = [build('unknownmon', { statPoints: points({ spa: 0 }) })]
    expect(same(a, [build('unknownmon', { statPoints: points({ spa: 1 }) })])).toBe(false)
    expect(same(a, [build('unknownmon', { statPoints: points({ spa: 0 }) })])).toBe(true)
  })

  it('is the same for builds with no Stat Points and no Stat Alignment', () => {
    const bare = () => [build('incineroar', { nature: undefined, statPoints: points() })]
    expect(same(bare(), bare())).toBe(true)
  })

  it('uses the Champions data for base stats when none are given', () => {
    const a = [build('charizard', { nature: 'timid', statPoints: points({ spe: 32 }) })]
    expect(sameBuilds(a, structuredClone(a))).toBe(true)
    expect(sameBuilds(a, [build('charizard', { nature: 'timid', statPoints: points() })])).toBe(
      false,
    )
  })
})

describe('defaultTournamentTeamName', () => {
  it('is the Tournament name and "Team"', () => {
    expect(defaultTournamentTeamName('Nice Regional')).toBe('Nice Regional Team')
  })

  it('is cut to 100 characters, never mid-emoji', () => {
    const name = defaultTournamentTeamName('🔥'.repeat(150))
    expect(Array.from(name)).toHaveLength(100)
    expect(name).toBe('🔥'.repeat(100))
  })
})
