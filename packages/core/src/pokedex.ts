// The Pokédex's details: what `GET /api/pokedex` sends and the web app keeps on the device beside
// the names list (ADR 17). This module holds only the shape and the look-ups, so the web app can
// use it through `@myvgc/core/schema`; the data itself is built from Showdown's Champions data in
// `pokedex-data.ts`, with Champions' corrections applied.
import { type ChampionsNames, type Named, searchNames } from './names-list'
import { type TypeId, typeName } from './pokemon-type'

/** A move's damage category. */
export const MOVE_CATEGORIES = ['Physical', 'Special', 'Status'] as const
export type MoveCategory = (typeof MOVE_CATEGORIES)[number]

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
  /**
   * Its accuracy as a percentage, or null when it never misses (Swords Dance, Aerial Ace). The
   * names list has only damaging moves' accuracy; this has every move's.
   */
  accuracy: number | null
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

const isType = (type: unknown): type is TypeId =>
  typeof type === 'string' && typeName(type) !== undefined

/**
 * Picked types from a value saved earlier: the first two of the 18 types in the saved list,
 * without repeats. Anything that isn't a list picks nothing.
 */
export function pickedTypesFrom(value: unknown): TypeId[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter(isType))].slice(0, 2)
}

/**
 * The Types page's two picked types by place: the first takes the type chart's column and the
 * second its row, and either can be empty.
 */
export type TypePlaces = readonly [column: TypeId | null, row: TypeId | null]

/**
 * The Types page's picks after a type is tapped. A picked type is unpicked and leaves its place
 * empty, so the other stays where it is. Another takes the first empty place, and with both taken
 * nothing changes.
 */
export function toggleTypePlace([column, row]: TypePlaces, type: TypeId): TypePlaces {
  if (column === type) return [null, row]
  if (row === type) return [column, null]
  if (column === null) return [type, row]
  return [column, row ?? type]
}

/**
 * The Types page's picks from a value saved earlier: a list of the column's type then the row's.
 * Anything that isn't one of the 18 types, or repeats the column's, leaves its place empty.
 */
export function typePlacesFrom(value: unknown): TypePlaces {
  const [column, row] = Array.isArray(value) ? value : []
  return [isType(column) ? column : null, isType(row) && row !== column ? row : null]
}

/**
 * The Pokédex's Moves tab: the moves whose name matches the query, as the pickers search, of the
 * picked type and category. The category comes from the Pokédex's details, so until they arrive
 * no move matches a picked category.
 */
export function searchPokedexMoves(
  names: Pick<ChampionsNames, 'moves' | 'moveTypes'>,
  pokedex: Pick<Pokedex, 'moves'> | undefined,
  query: string,
  filter: { type?: TypeId; category?: MoveCategory } = {},
): Named[] {
  return searchNames(names.moves, query).filter(
    ({ id }) =>
      (!filter.type || names.moveTypes[id] === filter.type) &&
      (!filter.category || pokedex?.moves[id]?.category === filter.category),
  )
}

/** The Items tab's filter: every item, only held items, or only Mega Stones. */
export const ITEM_FILTERS = ['all', 'held', 'megaStones'] as const
export type ItemFilter = (typeof ITEM_FILTERS)[number]

/** Whether an item is a Mega Stone: one that makes a Mega. */
export const isMegaStone = (item: PokedexItem | undefined) => !!item?.megas?.length

/**
 * The Pokédex's Items tab: the items whose name matches the query, as the pickers search, kept
 * to held items or Mega Stones. Which are Mega Stones comes from the Pokédex's details, so until
 * they arrive only `all` finds anything.
 */
export function searchPokedexItems(
  names: Pick<ChampionsNames, 'items'>,
  pokedex: Pick<Pokedex, 'items'> | undefined,
  query: string,
  filter: ItemFilter = 'all',
): Named[] {
  const found = searchNames(names.items, query)
  if (filter === 'all') return found
  if (!pokedex) return []
  return found.filter(({ id }) => isMegaStone(pokedex.items[id]) === (filter === 'megaStones'))
}

const inNameOrder = (ids: Iterable<string>, table: Record<string, string>): Named[] =>
  [...ids].map((id) => ({ id, name: table[id] ?? id })).sort((a, b) => a.name.localeCompare(b.name))

/** The moves a species or form can learn, in name order. */
export function movesItCanLearn(
  pokedex: Pokedex,
  moveNames: Record<string, string>,
  species: string,
): Named[] {
  return inNameOrder(speciesLearnset(pokedex, species), moveNames)
}

/** Every species and form that can learn a move, in name order: 44 for Fake Out. */
export function pokemonThatLearn(
  pokedex: Pokedex,
  speciesNames: Record<string, string>,
  move: string,
): Named[] {
  const index = pokedex.learnsets.moves.indexOf(move)
  if (index < 0) return []
  const lists = new Set(
    pokedex.learnsets.lists.flatMap((list, at) => (list.includes(index) ? [at] : [])),
  )
  return inNameOrder(
    Object.entries(pokedex.species)
      .filter(([, entry]) => entry.learnset !== undefined && lists.has(entry.learnset))
      .map(([id]) => id),
    speciesNames,
  )
}

/** Every species and form with an ability, in an ordinary slot or hidden, in name order. */
export function pokemonWithAbility(
  pokedex: Pick<Pokedex, 'species'>,
  speciesNames: Record<string, string>,
  ability: string,
): Named[] {
  return inNameOrder(
    Object.entries(pokedex.species)
      .filter(([, entry]) => entry.abilities.includes(ability) || entry.hiddenAbility === ability)
      .map(([id]) => id),
    speciesNames,
  )
}

/** What each of Showdown's targets means in a Doubles battle, as a move's entry says it. */
const TARGET_LABELS: Record<string, string> = {
  normal: 'One adjacent Pokémon',
  any: 'Any one Pokémon',
  adjacentAlly: 'One ally',
  adjacentAllyOrSelf: 'The user or an ally',
  adjacentFoe: 'One adjacent foe',
  allAdjacent: 'All adjacent Pokémon (spread)',
  allAdjacentFoes: 'Both foes (spread)',
  allies: 'The user and its ally',
  allySide: "The user's side",
  allyTeam: "The user's team",
  all: 'The whole field',
  foeSide: "The foes' side",
  randomNormal: 'A random foe',
  scripted: 'Depends on the move',
  self: 'The user',
}

/** A move's target in words, such as "Both foes (spread)" for Heat Wave. */
export const moveTargetLabel = (target: string) => TARGET_LABELS[target] ?? target
