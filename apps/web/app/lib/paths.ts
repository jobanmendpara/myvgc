// The paths to the web app's Tournament, Round, Team, Opponent, Pokédex and Settings pages, built in
// one place.
import type { SettingsSectionKey } from './settings-sections'

/** The path to a Tournament's page, such as "/tournaments/abc". */
export const tournamentPath = (tournamentId: string) => `/tournaments/${tournamentId}`

/** The path to the page that edits a Tournament's details, such as "/tournaments/abc/edit". */
export const editTournamentPath = (tournamentId: string) => `${tournamentPath(tournamentId)}/edit`

/** The path to the page that logs a new Round in a Tournament, such as "/tournaments/abc/rounds/new". */
export const newRoundPath = (tournamentId: string) => `${tournamentPath(tournamentId)}/rounds/new`

/** The path to a Round's page, such as "/tournaments/abc/rounds/def". */
export const roundPath = (tournamentId: string, roundId: string) =>
  `${tournamentPath(tournamentId)}/rounds/${roundId}`

/** The path to a Team's page, such as "/teams/abc". */
export const teamPath = (teamId: string) => `/teams/${teamId}`

/** The path to the page that edits a Team, such as "/teams/abc/edit". */
export const editTeamPath = (teamId: string) => `${teamPath(teamId)}/edit`

/** The path to an Opponent's page, such as "/opponents/abc". */
export const opponentPath = (opponentId: string) => `/opponents/${opponentId}`

/** The path to a species' or form's Pokédex entry, such as "/pokedex/species/incineroar". */
export const pokedexSpeciesPath = (species: string) => `/pokedex/species/${species}`

/** The path to the Pokédex's Types page, with the type chart and the two-type picker. */
export const pokedexTypesPath = '/pokedex/types'

/** The path to a type's Pokédex entry, such as "/pokedex/types/fire". */
export const pokedexTypePath = (type: string) => `${pokedexTypesPath}/${type}`

/** The path to a move's Pokédex entry, such as "/pokedex/moves/fakeout". */
export const pokedexMovePath = (move: string) => `/pokedex/moves/${move}`

/** The path to an item's Pokédex entry, such as "/pokedex/items/sitrusberry". */
export const pokedexItemPath = (item: string) => `/pokedex/items/${item}`

/** The path to an ability's Pokédex entry, such as "/pokedex/abilities/intimidate". */
export const pokedexAbilityPath = (ability: string) => `/pokedex/abilities/${ability}`

/** The path to a section of the Settings page, such as "/settings?section=player-details". */
export const settingsPath = (section: SettingsSectionKey) => `/settings?section=${section}`
