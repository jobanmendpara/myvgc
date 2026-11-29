// The type chart and the rules built on it. Hard-coded like the 18 types (DEV-263), so the web app
// works out Type matchups without loading Showdown's data. Champions' chart is Scarlet/Violet's;
// a test checks every pair against Showdown's Champions data.
import { TYPES, type TypeId } from './pokemon-type'

/** How much damage one attacking type does to one defending type. */
export type Effectiveness = 2 | 1 | 0.5 | 0

/** The types one attacking type hits for ×2, ×½ and ×0; it hits every other type for ×1. */
export type TypeAttacks = Record<2 | 0.5 | 0, readonly TypeId[]>

/** A combined multiplier for one or two defending types, largest first. */
export const MATCHUP_MULTIPLIERS = [4, 2, 1, 0.5, 0.25, 0] as const
export type MatchupMultiplier = (typeof MATCHUP_MULTIPLIERS)[number]

/** Type matchups: each attacking type, grouped by the damage it does, in the games' type order. */
export type TypeMatchups = Record<MatchupMultiplier, TypeId[]>

/** The type chart, by attacking type. */
const TYPE_CHART: Record<TypeId, TypeAttacks> = {
  normal: { 2: [], 0.5: ['rock', 'steel'], 0: ['ghost'] },
  fire: {
    2: ['grass', 'ice', 'bug', 'steel'],
    0.5: ['fire', 'water', 'rock', 'dragon'],
    0: [],
  },
  water: { 2: ['fire', 'ground', 'rock'], 0.5: ['water', 'grass', 'dragon'], 0: [] },
  electric: { 2: ['water', 'flying'], 0.5: ['electric', 'grass', 'dragon'], 0: ['ground'] },
  grass: {
    2: ['water', 'ground', 'rock'],
    0.5: ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'],
    0: [],
  },
  ice: {
    2: ['grass', 'ground', 'flying', 'dragon'],
    0.5: ['fire', 'water', 'ice', 'steel'],
    0: [],
  },
  fighting: {
    2: ['normal', 'ice', 'rock', 'dark', 'steel'],
    0.5: ['poison', 'flying', 'psychic', 'bug', 'fairy'],
    0: ['ghost'],
  },
  poison: { 2: ['grass', 'fairy'], 0.5: ['poison', 'ground', 'rock', 'ghost'], 0: ['steel'] },
  ground: {
    2: ['fire', 'electric', 'poison', 'rock', 'steel'],
    0.5: ['grass', 'bug'],
    0: ['flying'],
  },
  flying: { 2: ['grass', 'fighting', 'bug'], 0.5: ['electric', 'rock', 'steel'], 0: [] },
  psychic: { 2: ['fighting', 'poison'], 0.5: ['psychic', 'steel'], 0: ['dark'] },
  bug: {
    2: ['grass', 'psychic', 'dark'],
    0.5: ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'],
    0: [],
  },
  rock: { 2: ['fire', 'ice', 'flying', 'bug'], 0.5: ['fighting', 'ground', 'steel'], 0: [] },
  ghost: { 2: ['psychic', 'ghost'], 0.5: ['dark'], 0: ['normal'] },
  dragon: { 2: ['dragon'], 0.5: ['steel'], 0: ['fairy'] },
  dark: { 2: ['psychic', 'ghost'], 0.5: ['fighting', 'dark', 'fairy'], 0: [] },
  steel: { 2: ['ice', 'rock', 'fairy'], 0.5: ['fire', 'water', 'electric', 'steel'], 0: [] },
  fairy: { 2: ['fighting', 'dragon', 'dark'], 0.5: ['fire', 'poison', 'steel'], 0: [] },
}

/** How much damage an attacking type does to a defending type. */
export function effectiveness(attacker: TypeId, defender: TypeId): Effectiveness {
  const attacks = TYPE_CHART[attacker]
  if (attacks[2].includes(defender)) return 2
  if (attacks[0.5].includes(defender)) return 0.5
  if (attacks[0].includes(defender)) return 0
  return 1
}

/** What an attacking type hits for ×2, ×½ and ×0, as the Types page shows under "<Type> attacks". */
export function typeAttacks(attacker: TypeId): TypeAttacks {
  return TYPE_CHART[attacker]
}

/**
 * A Pokémon's Type matchups from its one or two types: the damage each attacking type does to
 * both types together. Abilities, items and weather don't change them.
 */
export function typeMatchups(types: readonly [TypeId] | readonly [TypeId, TypeId]): TypeMatchups {
  const defenders = [...new Set(types)]
  const matchups: TypeMatchups = { 4: [], 2: [], 1: [], 0.5: [], 0.25: [], 0: [] }
  for (const { id: attacker } of TYPES) {
    const multiplier = defenders.reduce<number>(
      (product, defender) => product * effectiveness(attacker, defender),
      1,
    ) as MatchupMultiplier
    matchups[multiplier].push(attacker)
  }
  return matchups
}
