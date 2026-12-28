import { describe, expect, it } from 'vitest'
import {
  moveTargetLabel,
  pickedTypesFrom,
  searchPokedexItems,
  searchPokedexMoves,
  searchPokedexSpecies,
  togglePickedType,
  toggleTypePlace,
  typePlacesFrom,
  weightPower,
} from '../src/schema'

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

describe('pickedTypesFrom', () => {
  it('reads back the picked types it was saved as, in order', () => {
    expect(pickedTypesFrom(['water', 'ground'])).toEqual(['water', 'ground'])
    expect(pickedTypesFrom(['fire'])).toEqual(['fire'])
    expect(pickedTypesFrom([])).toEqual([])
  })

  it('picks nothing when nothing was saved or the saved value is not a list', () => {
    expect(pickedTypesFrom(undefined)).toEqual([])
    expect(pickedTypesFrom('water')).toEqual([])
    expect(pickedTypesFrom({ water: true })).toEqual([])
  })

  it('leaves out anything that is not one of the 18 types, and repeats', () => {
    expect(pickedTypesFrom(['water', 'stellar', 3, 'water', 'ground'])).toEqual(['water', 'ground'])
  })

  it('keeps at most two, like togglePickedType', () => {
    expect(pickedTypesFrom(['fire', 'dark', 'water'])).toEqual(['fire', 'dark'])
  })
})

describe('toggleTypePlace', () => {
  it("picks the column's type, then the row's", () => {
    expect(toggleTypePlace([null, null], 'water')).toEqual(['water', null])
    expect(toggleTypePlace(['water', null], 'ground')).toEqual(['water', 'ground'])
  })

  it('changes nothing when a third type is tapped', () => {
    expect(toggleTypePlace(['water', 'ground'], 'fire')).toEqual(['water', 'ground'])
  })

  it('leaves the other type in its place when one is unpicked', () => {
    expect(toggleTypePlace(['water', 'ground'], 'water')).toEqual([null, 'ground'])
    expect(toggleTypePlace(['water', 'ground'], 'ground')).toEqual(['water', null])
  })

  it('gives the next pick the freed place', () => {
    expect(toggleTypePlace([null, 'ground'], 'fire')).toEqual(['fire', 'ground'])
  })
})

describe('typePlacesFrom', () => {
  it('reads back the places it was saved as, an empty one included', () => {
    expect(typePlacesFrom(['water', 'ground'])).toEqual(['water', 'ground'])
    expect(typePlacesFrom([null, 'ground'])).toEqual([null, 'ground'])
    expect(typePlacesFrom(['fire'])).toEqual(['fire', null])
  })

  it('leaves a place empty for anything but another of the 18 types', () => {
    expect(typePlacesFrom(undefined)).toEqual([null, null])
    expect(typePlacesFrom(['stellar', 'water'])).toEqual([null, 'water'])
    expect(typePlacesFrom(['water', 'water', 'fire'])).toEqual(['water', null])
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

describe('searchPokedexMoves', () => {
  const names = {
    moves: {
      fakeout: 'Fake Out',
      flareblitz: 'Flare Blitz',
      heatwave: 'Heat Wave',
      willowisp: 'Will-O-Wisp',
      protect: 'Protect',
    },
    moveTypes: {
      fakeout: 'normal',
      flareblitz: 'fire',
      heatwave: 'fire',
      willowisp: 'fire',
      protect: 'normal',
    },
  } satisfies Parameters<typeof searchPokedexMoves>[0]
  const pokedex = {
    moves: {
      fakeout: { category: 'Physical' },
      flareblitz: { category: 'Physical' },
      heatwave: { category: 'Special' },
      willowisp: { category: 'Status' },
      protect: { category: 'Status' },
    },
  } as unknown as Parameters<typeof searchPokedexMoves>[1]
  const ids = (found: { id: string }[]) => found.map(({ id }) => id)

  it('lists every move in name order with no query and no filters', () => {
    expect(ids(searchPokedexMoves(names, pokedex, ''))).toEqual([
      'fakeout',
      'flareblitz',
      'heatwave',
      'protect',
      'willowisp',
    ])
  })

  it('finds a move by name', () => {
    expect(ids(searchPokedexMoves(names, pokedex, 'fla'))).toEqual(['flareblitz'])
  })

  it('keeps only moves of the picked type and category', () => {
    expect(ids(searchPokedexMoves(names, pokedex, '', { type: 'fire' }))).toEqual([
      'flareblitz',
      'heatwave',
      'willowisp',
    ])
    expect(ids(searchPokedexMoves(names, pokedex, '', { category: 'Status' }))).toEqual([
      'protect',
      'willowisp',
    ])
    expect(
      ids(searchPokedexMoves(names, pokedex, '', { type: 'fire', category: 'Physical' })),
    ).toEqual(['flareblitz'])
  })

  it('finds no move in a category until the Pokédex’s details arrive', () => {
    expect(searchPokedexMoves(names, undefined, '', { category: 'Physical' })).toEqual([])
    expect(ids(searchPokedexMoves(names, undefined, '', { type: 'normal' }))).toEqual([
      'fakeout',
      'protect',
    ])
  })
})

describe('searchPokedexItems', () => {
  const names = {
    items: {
      charizarditex: 'Charizardite X',
      sitrusberry: 'Sitrus Berry',
      meowsticite: 'Meowsticite',
      choicescarf: 'Choice Scarf',
    },
  }
  const pokedex = {
    items: {
      charizarditex: { megas: ['charizardmegax'] },
      sitrusberry: {},
      meowsticite: { megas: ['meowsticmmega', 'meowsticfmega'] },
      choicescarf: {},
    },
  } as unknown as Parameters<typeof searchPokedexItems>[1]
  const ids = (found: { id: string }[]) => found.map(({ id }) => id)

  it('lists every item in name order', () => {
    expect(ids(searchPokedexItems(names, pokedex, ''))).toEqual([
      'charizarditex',
      'choicescarf',
      'meowsticite',
      'sitrusberry',
    ])
  })

  it('keeps one category’s items', () => {
    expect(ids(searchPokedexItems(names, pokedex, '', 'Stat Boost'))).toEqual(['choicescarf'])
    expect(ids(searchPokedexItems(names, pokedex, '', 'Berry'))).toEqual(['sitrusberry'])
    expect(ids(searchPokedexItems(names, pokedex, '', 'Mega Stone'))).toEqual([
      'charizarditex',
      'meowsticite',
    ])
    expect(ids(searchPokedexItems(names, pokedex, 'char', 'Mega Stone'))).toEqual(['charizarditex'])
  })

  it('finds nothing in a filter until the Pokédex’s details arrive', () => {
    expect(searchPokedexItems(names, undefined, '', 'Mega Stone')).toEqual([])
    expect(searchPokedexItems(names, undefined, 'sitrus')).toEqual([
      { id: 'sitrusberry', name: 'Sitrus Berry' },
    ])
  })
})

describe('moveTargetLabel', () => {
  it('says what a target means in a Doubles battle', () => {
    expect(moveTargetLabel('allAdjacentFoes')).toBe('Both foes (spread)')
    expect(moveTargetLabel('normal')).toBe('One adjacent Pokémon')
    expect(moveTargetLabel('self')).toBe('The user')
  })

  it('falls back to the data’s own word for a target it doesn’t know', () => {
    expect(moveTargetLabel('somethingnew')).toBe('somethingnew')
  })
})
