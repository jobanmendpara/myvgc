import { describe, expect, it } from 'vitest'
import { modDexes } from '../src/champions'
import { effectiveness, type TypeId, TYPES, typeAttacks, typeMatchups } from '../src/schema'

// Showdown's codes for the damage a defending type takes: normal, weak, resists, immune.
const SHOWDOWN_EFFECTIVENESS = [1, 2, 0.5, 0]

describe.each(Object.entries(modDexes))('the type chart against Showdown’s %s data', (_, dex) => {
  it('has the same types, without Stellar', () => {
    const ids = dex.types
      .all()
      .map((type) => type.id)
      .filter((id) => id !== 'stellar')
    expect(ids.sort()).toEqual(TYPES.map((type) => type.id).sort())
  })

  it.each(TYPES.map((type) => type.id))('matches every attacking type against %s', (defender) => {
    const damageTaken = dex.types.get(defender).damageTaken
    for (const attacker of TYPES) {
      expect(effectiveness(attacker.id, defender), `${attacker.name} → ${defender}`).toBe(
        SHOWDOWN_EFFECTIVENESS[damageTaken[attacker.name]!],
      )
    }
  })
})

describe('typeMatchups', () => {
  it('gives Garchomp (Dragon/Ground) ×4 from Ice', () => {
    const matchups = typeMatchups(['dragon', 'ground'])
    expect(matchups[4]).toEqual(['ice'])
    expect(matchups[2]).toEqual(['dragon', 'fairy'])
    expect(matchups[0]).toEqual(['electric'])
  })

  it('gives Water/Ground a single weakness, ×4 from Grass', () => {
    const matchups = typeMatchups(['water', 'ground'])
    expect(matchups[4]).toEqual(['grass'])
    expect(matchups[2]).toEqual([])
  })

  it('gives Normal/Ghost immunities to Normal, Fighting and Ghost', () => {
    const matchups = typeMatchups(['normal', 'ghost'])
    expect(matchups[0]).toEqual(['normal', 'fighting', 'ghost'])
    expect(matchups[2]).toEqual(['dark'])
  })

  it('gives ×¼ where both types resist', () => {
    expect(typeMatchups(['fire', 'dragon'])[0.25]).toEqual(['fire', 'grass'])
  })

  it('combines one type with itself only once', () => {
    expect(typeMatchups(['fire', 'fire'])).toEqual(typeMatchups(['fire']))
  })

  it('lists every attacking type exactly once', () => {
    const matchups = typeMatchups(['steel', 'fairy'])
    const listed = Object.values(matchups).flat()
    expect(listed.sort()).toEqual(TYPES.map((type) => type.id).sort())
  })
})

describe('typeAttacks', () => {
  it('gives the types Ground hits for ×2, ×½ and ×0', () => {
    expect(typeAttacks('ground')).toEqual({
      2: ['fire', 'electric', 'poison', 'rock', 'steel'],
      0.5: ['grass', 'bug'],
      0: ['flying'],
    })
  })

  it('agrees with effectiveness for every pair', () => {
    for (const { id: attacker } of TYPES) {
      const attacks = typeAttacks(attacker)
      for (const { id: defender } of TYPES) {
        const expected = ([2, 0.5, 0] as const).find((m) => attacks[m].includes(defender)) ?? 1
        expect(effectiveness(attacker, defender)).toBe(expected)
      }
    }
  })

  it('lists its types in the games’ order', () => {
    const order = TYPES.map((type) => type.id) as TypeId[]
    for (const { id } of TYPES) {
      for (const group of Object.values(typeAttacks(id))) {
        expect(group).toEqual([...group].sort((a, b) => order.indexOf(a) - order.indexOf(b)))
      }
    }
  })
})
