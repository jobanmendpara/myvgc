// The paths to the web app's Tournament, Round, Team, Opponent, Pokédex and Settings pages, built in
// one place.
import { type TypeId, typeName } from '@myvgc/core/schema'
import type { SettingsSectionKey } from './settings-sections'

/** The path to a Tournament's page, such as "/tournaments/abc". */
export const tournamentPath = (tournamentId: string) => `/tournaments/${tournamentId}`

/** The path to the page that edits a Tournament's details, such as "/tournaments/abc/edit". */
export const editTournamentPath = (tournamentId: string) => `${tournamentPath(tournamentId)}/edit`

/** The path to the page that logs a new Round in a Tournament, such as "/tournaments/abc/rounds/new". */
export const newRoundPath = (tournamentId: string) => `${tournamentPath(tournamentId)}/rounds/new`

/**
 * The path to the Team builder page that reviews a Teamsheet uploaded to a Tournament, such as
 * "/tournaments/abc/teamsheet". It only opens with a draft carried from the Tournament's page.
 */
export const tournamentTeamsheetPath = (tournamentId: string) =>
  `${tournamentPath(tournamentId)}/teamsheet`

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

/**
 * The path a Type icon opens, such as "/pokedex/types?type=fire": the Types page, which picks that
 * type for the chart and for the Pokémon tab's filter. The type is in the address so the link
 * works in a new tab.
 */
export const pokedexTypesPickPath = (type: TypeId) => `${pokedexTypesPath}?type=${type}`

/** The type a Types page address asks to pick, or undefined for no type or one that isn't one of the 18. */
export function pickedTypeFromQuery(value: unknown): TypeId | undefined {
  const id = Array.isArray(value) ? value[0] : value
  return typeof id === 'string' && typeName(id) ? (id as TypeId) : undefined
}

/** The path to a move's Pokédex entry, such as "/pokedex/moves/fakeout". */
export const pokedexMovePath = (move: string) => `/pokedex/moves/${move}`

/** The path to an item's Pokédex entry, such as "/pokedex/items/sitrusberry". */
export const pokedexItemPath = (item: string) => `/pokedex/items/${item}`

/** The path to an ability's Pokédex entry, such as "/pokedex/abilities/intimidate". */
export const pokedexAbilityPath = (ability: string) => `/pokedex/abilities/${ability}`

/** The path to a section of the Settings page, such as "/settings?section=player-details". */
export const settingsPath = (section: SettingsSectionKey) => `/settings?section=${section}`
