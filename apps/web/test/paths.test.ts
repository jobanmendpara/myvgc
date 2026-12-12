import { describe, expect, it } from 'vitest'
import {
  editTeamPath,
  editTournamentPath,
  newRoundPath,
  opponentPath,
  pokedexAbilityPath,
  pokedexItemPath,
  pokedexMovePath,
  pokedexSpeciesPath,
  pickedTypeFromQuery,
  pokedexTypePath,
  pokedexTypesPickPath,
  roundPath,
  settingsPath,
  teamPath,
  tournamentPath,
} from '../app/lib/paths'

describe('Tournament and Round links', () => {
  it("links to a Tournament's page and its edit page", () => {
    expect(tournamentPath('tournament')).toBe('/tournaments/tournament')
    expect(editTournamentPath('tournament')).toBe('/tournaments/tournament/edit')
  })

  it('links to logging a new Round in a Tournament', () => {
    expect(newRoundPath('tournament')).toBe('/tournaments/tournament/rounds/new')
  })

  it("links to the Round's page in its Tournament", () => {
    expect(roundPath('tournament', 'round')).toBe('/tournaments/tournament/rounds/round')
  })
})

describe('Team and Opponent links', () => {
  it("links to a Team's page and its edit page", () => {
    expect(teamPath('team')).toBe('/teams/team')
    expect(editTeamPath('team')).toBe('/teams/team/edit')
  })

  it("links to an Opponent's page", () => {
    expect(opponentPath('opponent')).toBe('/opponents/opponent')
  })
})

describe('Pokédex links', () => {
  it("links to a species' or form's entry", () => {
    expect(pokedexSpeciesPath('charizardmegax')).toBe('/pokedex/species/charizardmegax')
  })

  it("links to a move's, an item's and an ability's entry", () => {
    expect(pokedexMovePath('fakeout')).toBe('/pokedex/moves/fakeout')
    expect(pokedexItemPath('charizarditex')).toBe('/pokedex/items/charizarditex')
    expect(pokedexAbilityPath('intimidate')).toBe('/pokedex/abilities/intimidate')
  })

  it("links to a type's entry", () => {
    expect(pokedexTypePath('fire')).toBe('/pokedex/types/fire')
  })
})

describe('Settings links', () => {
  it('links to a section of the Settings page', () => {
    expect(settingsPath('player-details')).toBe('/settings?section=player-details')
    expect(settingsPath('appearance')).toBe('/settings?section=appearance')
  })
})

describe('the path a Type icon opens', () => {
  it('is the Types page with the type in the address', () => {
    expect(pokedexTypesPickPath('fire')).toBe('/pokedex/types?type=fire')
  })

  it('reads back the type it was given', () => {
    expect(pickedTypeFromQuery('fire')).toBe('fire')
    expect(pickedTypeFromQuery(['water', 'fire'])).toBe('water')
  })

  it('ignores a missing, empty or unknown type', () => {
    expect(pickedTypeFromQuery(undefined)).toBeUndefined()
    expect(pickedTypeFromQuery('')).toBeUndefined()
    expect(pickedTypeFromQuery('shadow')).toBeUndefined()
    expect(pickedTypeFromQuery(null)).toBeUndefined()
  })
})
