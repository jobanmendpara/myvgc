// The Pokédex's details: what `GET /api/pokedex` sends and the web app keeps on the device beside
// the names list (ADR 17). This module holds only the shape and the look-ups, so the web app can
// use it through `@myvgc/core/schema`; the data itself is built from Showdown's Champions data in
// `pokedex-data.ts`, with Champions' corrections applied.
import { type ChampionsNames, type Named, searchNames } from './names-list'
import type { TypeId } from './pokemon-type'

/** A move's damage category. */
export type MoveCategory = 'Physical' | 'Special' | 'Status'

/** Both of an entry's descriptions: the short one for detail tooltips, the long one for entries. */
export interface Described {
  shortDesc: string
  /** The long description, or the short one when the data has no long one. */
  desc: string
}

export interface PokedexMove extends Described {
  category: MoveCategory
  /** The PP Champions shows, which isn't the stored PP (see `championsPp`). */
  pp: number
  priority: number
  /** Showdown's target, such as `normal`, `allAdjacentFoes` (a spread move) or `self`. */
  target: string
  /** Whether the move makes contact. */
  contact: boolean
}

export interface PokedexItem extends Described {
  /** The Megas a Mega Stone makes: one, or one per form (Meowsticite). */
  megas?: string[]
}

export interface PokedexSpecies {
  weightkg: number
  /** The abilities in its ordinary slots, by ID. */
  abilities: string[]
  hiddenAbility?: string
  /**
   * Its base species, or, when Champions doesn't have the base species, its family's first form
   * that Champions does have (Floette-Mega's is Floette-Eternal).
   */
  baseSpecies: string
  /** Every form of its family that Champions has, base species first, itself included. */
  forms: string[]
  /** The Mega Stone a Mega needs. */
  megaStone?: string
  /** Its list of learnable moves in `learnsets.lists`; none when the data has none for it. */
  learnset?: number
}

export interface Pokedex {
  species: Record<string, PokedexSpecies>
  moves: Record<string, PokedexMove>
  items: Record<string, PokedexItem>
  abilities: Record<string, Described>
  /**
   * The moves each species or form can learn, packed: each distinct list once, as indexes into
   * `moves`. Forms that learn what their base species learns share its list.
   */
  learnsets: { moves: string[]; lists: number[][] }
}

/** The moves a species or form can learn, by ID; none for one the Pokédex doesn't have. */
export function speciesLearnset(pokedex: Pokedex, species: string): string[] {
  const list = pokedex.species[species]?.learnset
  if (list === undefined) return []
  return (pokedex.learnsets.lists[list] ?? []).map((index) => pokedex.learnsets.moves[index]!)
}

/**
 * The PP Champions shows for a move. Champions caps every move at 20 PP and then counts its PP
 * boosts, as `(min(pp, 20) / 5 + 1) × 4`; a move that takes no boosts keeps its own.
 */
export function championsPp(move: { pp: number; noPPBoosts?: boolean }): number {
  return move.noPPBoosts ? move.pp : (Math.min(move.pp, 20) / 5 + 1) * 4
}

/** The weights, in kg, at which Low Kick's and Grass Knot's power goes up, heaviest first. */
const WEIGHT_POWERS = [
  [200, 120],
  [100, 100],
  [50, 80],
  [25, 60],
  [10, 40],
] as const

/** Low Kick's and Grass Knot's power against a Pokémon of this weight, in kg. */
export function weightPower(weightkg: number): number {
  return WEIGHT_POWERS.find(([kg]) => weightkg >= kg)?.[1] ?? 20
}

/**
 * The Pokédex's Pokémon tab: the species and forms whose name matches the query, as the pickers
 * search, that have every picked type (up to two, in either order).
 */
export function searchPokedexSpecies(
  names: Pick<ChampionsNames, 'species' | 'typesBySpecies'>,
  query: string,
  types: readonly TypeId[],
): Named[] {
  return searchNames(names.species, query).filter(({ id }) =>
    types.every((type) => names.typesBySpecies[id]?.includes(type)),
  )
}

/**
 * The Pokémon tab's type filter after a type is tapped: a picked type is unpicked, and a third
 * replaces the first one picked, so at most two are ever picked.
 */
export function togglePickedType(picked: readonly TypeId[], type: TypeId): TypeId[] {
  return picked.includes(type)
    ? picked.filter((other) => other !== type)
    : [...picked.slice(-1), type]
}
