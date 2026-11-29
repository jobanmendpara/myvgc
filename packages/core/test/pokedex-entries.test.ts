import { describe, expect, it } from 'vitest'
import { searchPokedexSpecies, togglePickedType, weightPower } from '../src/schema'

describe('searchPokedexSpecies', () => {
  const names = {
    species: {
      incineroar: 'Incineroar',
      charizard: 'Charizard',
      charizardmegax: 'Charizard-Mega-X',
      houndoom: 'Houndoom',
      tyranitar: 'Tyranitar',
      chandelure: 'Chandelure',
    },
    typesBySpecies: {
      incineroar: ['fire', 'dark'],
      charizard: ['fire', 'flying'],
      charizardmegax: ['fire', 'dragon'],
      houndoom: ['dark', 'fire'],
      tyranitar: ['rock', 'dark'],
      chandelure: ['ghost', 'fire'],
    },
  } satisfies Parameters<typeof searchPokedexSpecies>[0]
  const ids = (found: { id: string }[]) => found.map(({ id }) => id)

  it('lists every species and form in name order with no query and no types', () => {
    expect(ids(searchPokedexSpecies(names, '', []))).toEqual([
      'chandelure',
      'charizard',
      'charizardmegax',
      'houndoom',
      'incineroar',
      'tyranitar',
    ])
  })

  it('finds a species by name, those starting with the query first', () => {
    expect(ids(searchPokedexSpecies(names, 'incin', []))).toEqual(['incineroar'])
    expect(ids(searchPokedexSpecies(names, 'char', []))).toEqual(['charizard', 'charizardmegax'])
    expect(ids(searchPokedexSpecies(names, 'mega x', []))).toEqual(['charizardmegax'])
  })

  it('keeps only species with the one picked type', () => {
    expect(ids(searchPokedexSpecies(names, '', ['dark']))).toEqual([
      'houndoom',
      'incineroar',
      'tyranitar',
    ])
  })

  it('keeps only species with both picked types, in either order', () => {
    expect(ids(searchPokedexSpecies(names, '', ['fire', 'dark']))).toEqual([
      'houndoom',
      'incineroar',
    ])
    expect(ids(searchPokedexSpecies(names, 'inc', ['dark', 'fire']))).toEqual(['incineroar'])
  })
})

describe('togglePickedType', () => {
  it('picks a type, then a second', () => {
    expect(togglePickedType([], 'fire')).toEqual(['fire'])
    expect(togglePickedType(['fire'], 'dark')).toEqual(['fire', 'dark'])
  })

  it('unpicks a picked type', () => {
    expect(togglePickedType(['fire', 'dark'], 'fire')).toEqual(['dark'])
  })

  it('replaces the first type picked when a third is picked', () => {
    expect(togglePickedType(['fire', 'dark'], 'water')).toEqual(['dark', 'water'])
  })
})

describe('weightPower', () => {
  it.each([
    [0.1, 20],
    [9.9, 20],
    [10, 40],
    [24.9, 40],
    [25, 60],
    [49.9, 60],
    [50, 80],
    [83, 80],
    [99.9, 80],
    [100, 100],
    [199.9, 100],
    [200, 120],
    [999.9, 120],
  ])('gives Low Kick and Grass Knot %s kg → %s power', (kg, power) => {
    expect(weightPower(kg)).toBe(power)
  })
})
