import { describe, expect, it } from 'vitest'
import {
  adminPath,
  dashboardPath,
  editTeamPath,
  editTournamentPath,
  homePath,
  loginPath,
  newRoundPath,
  newTeamBuildPath,
  newTeamImagesPath,
  newTeamPastePath,
  newTeamPath,
  newTeamTeamsheetPath,
  newTournamentPath,
  opponentPath,
  opponentsPath,
  pokedexAbilityPath,
  pokedexItemPath,
  pokedexMovePath,
  pokedexSpeciesPath,
  pickedTypeFromQuery,
  pokedexPath,
  pokedexTypePath,
  pokedexTypesPickPath,
  roundPath,
  settingsPagePath,
  settingsPath,
  signupPath,
  statisticsPath,
  teamPath,
  teamsPath,
  tournamentPath,
  tournamentsPath,
} from '../app/lib/paths'

describe('links to the areas and the account pages', () => {
  it("links to each area's own page", () => {
    expect([
      dashboardPath,
      tournamentsPath,
      teamsPath,
      opponentsPath,
      statisticsPath,
      pokedexPath,
    ]).toEqual(['/dashboard', '/tournaments', '/teams', '/opponents', '/statistics', '/pokedex'])
  })

  it('links to home, logging in, signing up, Settings and Admin', () => {
    expect([homePath, loginPath, signupPath, settingsPagePath, adminPath]).toEqual([
      '/',
      '/login',
      '/signup',
      '/settings',
      '/admin',
    ])
  })
})

describe('new Team and new Tournament links', () => {
  it('links to logging a new Tournament', () => {
    expect(newTournamentPath).toBe('/tournaments/new')
  })

  it('links to each way of adding a Team', () => {
    expect(newTeamPath).toBe('/teams/new')
    expect(newTeamPastePath).toBe('/teams/new/paste')
    expect(newTeamBuildPath).toBe('/teams/new/build')
    expect(newTeamTeamsheetPath).toBe('/teams/new/teamsheet')
    expect(newTeamImagesPath).toBe('/teams/new/images')
  })
})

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
    expect(settingsPath('your-data')).toBe('/settings?section=your-data')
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
