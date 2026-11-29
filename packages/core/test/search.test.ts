import { describe, expect, it } from 'vitest'
import { searchOpponents, searchTeams, searchTournaments, speciesFound } from '../src/search'

const opponent = (displayName: string, aliases: string[] = []) => ({
  id: displayName,
  displayName,
  aliases,
  opponentTeamSpecies: [],
})

const opponents = [
  opponent('Wolfe Glick', ['Wolfey']),
  opponent('John'),
  opponent('Aaron Zheng', ['Cybertron']),
  opponent('Sejun Park'),
]

const ids = (items: { id: string }[]) => items.map((item) => item.id)

describe('Searching a list', () => {
  it('finds a name typed with swapped letters', () => {
    expect(ids(searchOpponents(opponents, 'Jhon'))).toEqual(['John'])
  })

  it('returns the whole list in its usual order for an empty query', () => {
    const order = ['Wolfe Glick', 'John', 'Aaron Zheng', 'Sejun Park']
    expect(ids(searchOpponents(opponents, ''))).toEqual(order)
    expect(ids(searchOpponents(opponents, '   '))).toEqual(order)
  })

  it('ranks an exact match first, then names starting with the query, then fuzzy matches', () => {
    const players = [
      opponent('Jhonatan Silva'),
      opponent('Johnny Ace'),
      opponent('Sam', ['john']),
      opponent('Jonathan'),
    ]
    expect(ids(searchOpponents(players, 'john'))).toEqual(['Sam', 'Johnny Ace', 'Jhonatan Silva'])
  })

  it('ignores accents and the order of words', () => {
    const players = [opponent('Éric Rios'), opponent('Aaron Zheng')]
    expect(ids(searchOpponents(players, 'eric'))).toEqual(['Éric Rios'])
    expect(ids(searchOpponents(players, 'zheng aaron'))).toEqual(['Aaron Zheng'])
  })

  it('finds an Opponent by an Alias', () => {
    expect(ids(searchOpponents(opponents, 'cyber'))).toEqual(['Aaron Zheng'])
  })

  it('finds a Team by the species of a Pokémon build', () => {
    const team = (id: string, species: string[]) => ({
      id,
      name: id,
      pokemon: species.map((s) => ({ species: s, names: { species: s } })),
    })
    const teams = [team('Sun', ['Charizard', 'Venusaur']), team('Rain', ['Pelipper', 'Archaludon'])]
    expect(ids(searchTeams(teams, 'archaludn'))).toEqual(['Rain'])
  })

  it('finds a Tournament by its Organizer or location', () => {
    const tournament = (id: string, organizer: string | null, location: string | null) => ({
      id,
      name: id,
      organizer,
      location,
    })
    const tournaments = [
      tournament('Cup', 'Limitless', null),
      tournament('Regional', 'Play! Pokémon', 'Stuttgart'),
    ]
    expect(ids(searchTournaments(tournaments, 'limitles'))).toEqual(['Cup'])
    expect(ids(searchTournaments(tournaments, 'stutgart'))).toEqual(['Regional'])
  })
})

describe('Search by Pokémon', () => {
  // Rotom's family and Incineroar's, as the Pokédex has them.
  const pokedex = {
    rotom: { baseSpecies: 'rotom', forms: ['rotom', 'rotomwash', 'rotomheat'] },
    rotomwash: { baseSpecies: 'rotom', forms: ['rotom', 'rotomwash', 'rotomheat'] },
    rotomheat: { baseSpecies: 'rotom', forms: ['rotom', 'rotomwash', 'rotomheat'] },
    incineroar: { baseSpecies: 'incineroar', forms: ['incineroar'] },
    charizard: { baseSpecies: 'charizard', forms: ['charizard', 'charizardmegax'] },
    charizardmegax: { baseSpecies: 'charizard', forms: ['charizard', 'charizardmegax'] },
  }
  const brought = (id: string, ...teams: string[][]) => ({
    ...opponent(id),
    opponentTeamSpecies: teams.map((species, i) => ({ tournamentId: `t${i}`, species })),
  })
  const players = [
    brought('Wash', ['rotomwash', 'amoonguss']),
    brought('Heat', ['incineroar'], ['rotomheat']),
    brought('Plain', ['rotom']),
    brought('None'),
    brought('Zard', ['charizardmegax']),
  ]

  it('finds an Opponent who brought any of the picked species', () => {
    const found = speciesFound(['amoonguss', 'incineroar'], pokedex)
    expect(ids(searchOpponents(players, '', found))).toEqual(['Wash', 'Heat'])
  })

  it('finds every form when a base species is picked, and only that form when a form is', () => {
    expect(ids(searchOpponents(players, '', speciesFound(['rotom'], pokedex)))).toEqual([
      'Wash',
      'Heat',
      'Plain',
    ])
    expect(ids(searchOpponents(players, '', speciesFound(['rotomwash'], pokedex)))).toEqual([
      'Wash',
    ])
    expect(ids(searchOpponents(players, '', speciesFound(['charizard'], pokedex)))).toEqual([
      'Zard',
    ])
  })

  it('finds only the picked species itself while the Pokédex is not on the device', () => {
    expect(ids(searchOpponents(players, '', speciesFound(['rotom'], undefined)))).toEqual(['Plain'])
  })

  it('needs a row to match the typed text too', () => {
    const found = speciesFound(['rotom'], pokedex)
    expect(ids(searchOpponents(players, 'heat', found))).toEqual(['Heat'])
  })

  it('narrows nothing with no picks', () => {
    expect(ids(searchOpponents(players, '', speciesFound([], pokedex)))).toHaveLength(5)
  })

  it('finds a Tournament through its Team snapshot or an Opponent’s Team there', () => {
    const tournament = (id: string, mine: string[] | null, theirs: string[][]) => ({
      id,
      name: id,
      organizer: null,
      location: null,
      team: mine && { pokemon: mine.map((species) => ({ species })) },
      opponentTeams: theirs.map((species) => ({ pokemon: species.map((s) => ({ species: s })) })),
    })
    const tournaments = [
      tournament('Mine', ['incineroar'], []),
      tournament('Theirs', null, [['amoonguss'], ['rotomwash']]),
      tournament('Neither', ['amoonguss'], [['charizard']]),
    ]
    const found = speciesFound(['incineroar', 'rotom'], pokedex)
    expect(ids(searchTournaments(tournaments, '', found))).toEqual(['Mine', 'Theirs'])
  })

  it('finds a Team through one of its Pokémon builds', () => {
    const team = (id: string, species: string[]) => ({
      id,
      name: id,
      pokemon: species.map((s) => ({ species: s, names: { species: s } })),
    })
    const teams = [team('Sun', ['charizardmegax']), team('Rain', ['pelipper'])]
    expect(ids(searchTeams(teams, '', speciesFound(['charizard'], pokedex)))).toEqual(['Sun'])
  })
})
