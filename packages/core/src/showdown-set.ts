// The shape of each file in `data/showdown/`: one Champions mod's data, as
// `scripts/extract-showdown.ts` writes it from Showdown's own `Dex` (ADR 41). Types only.
import type { BaseStats } from './stat-values.ts'

export interface Described {
  desc: string
  shortDesc: string
}

export interface ExtractedSpecies {
  name: string
  num: number
  tags?: string[]
  baseSpecies: string
  otherFormes?: string[]
  cosmeticFormes?: string[]
  battleOnly?: string | string[]
  changesFrom?: string
  requiredItem?: string
  abilities: Record<string, string>
  baseStats: BaseStats
  types: string[]
  weightkg: number
  /** The key in `learnsets` of what it learns: its own, or that of the form it comes from. */
  learnsetId: string
}

export interface ExtractedMove extends Described {
  name: string
  type: string
  category: 'Physical' | 'Special' | 'Status'
  basePower: number
  accuracy: number | true
  /** Stored PP as Showdown's `Dex` gives it, which Champions caps at 20. */
  pp: number
  noPPBoosts?: true
  priority: number
  target: string
  contact?: true
  /** Each secondary effect, with its chance if it has one. */
  secondaries?: { chance?: number }[]
}

export interface ExtractedItem extends Described {
  name: string
  /** Species name → the Mega it turns that species into. */
  megaStone?: Record<string, string>
}

export interface ExtractedAbility extends Described {
  name: string
}

export interface ExtractedType {
  name: string
  damageTaken: Record<string, number>
}

/**
 * A species or form Champions doesn't have: only what legality says about it, what the Teamsheet
 * writes it as (`battleOnly`), and its forms.
 */
export interface OutsideSpecies {
  name: string
  num: number
  tags?: string[]
  baseSpecies: string
  otherFormes?: string[]
  battleOnly?: string | string[]
  cosmeticFormes?: string[]
  abilities: Record<string, string>
}

/** One mod's data, keyed by Showdown ID: what Champions has, and names for what it doesn't. */
export interface ExtractedSet {
  species: Record<string, ExtractedSpecies>
  /**
   * What Showdown knows and Champions doesn't have, so legality can still name it, say why it is
   * banned, and count it in Species Clause. It includes base species of forms Champions has
   * (Floette, of Floette-Eternal).
   */
  outside: {
    species: Record<string, OutsideSpecies>
    moves: Record<string, { name: string }>
    items: Record<string, { name: string }>
    abilities: Record<string, { name: string }>
  }
  moves: Record<string, ExtractedMove>
  items: Record<string, ExtractedItem>
  abilities: Record<string, ExtractedAbility>
  natures: Record<string, { name: string }>
  /**
   * Each type with Showdown's code for the damage it takes from each attacking type, by name: 0
   * normal, 1 weak, 2 resists, 3 immune.
   */
  types: Record<string, ExtractedType>
  /** Move IDs, including any the species learns that this mod doesn't have. */
  learnsets: Record<string, string[]>
  /** Showdown's aliases for the entries above, `outside` too: alias → ID. */
  aliases: Record<string, string>
}
