// A reference, not an import: the API and web app typecheck this file and need the declaration too.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./pkmn-mods.d.ts" />
import { Dex, type ID, type ModData } from '@pkmn/dex'
import * as championsMod from '@pkmn/mods/champions'
import * as championsRegMbMod from '@pkmn/mods/championsregmb'
import {
  BALANCE_CORRECTIONS,
  type BalanceCorrection,
  correctedBaseStats,
  correctedMoveNumbers,
  moveNumbers,
  targetedValue,
} from './balance-corrections'
import type { ChampionsMod } from './calendar'
import type { RegulationCorrection, UpstreamEntry } from './regulation-corrections'
import type { ChampionsNames, Named, NamesTable } from './names-list'
import { type MovePowerAccuracy, type TypeId, typeName } from './pokemon-type'
import type { BaseStats } from './stat-values'

// Showdown's Champions data, pinned through exact versions of @pkmn/dex and @pkmn/mods (ADR 12).
const dex = Dex.mod('champions' as ID, championsMod as unknown as ModData)

/** The data for each mod, latest Regulation first. Legality reads a Regulation's own. */
export const modDexes: Record<ChampionsMod, typeof dex> = {
  champions: dex,
  championsregmb: Dex.mod('championsregmb' as ID, championsRegMbMod as unknown as ModData),
}
const allDexes = Object.values(modDexes)

type Learnsets = Record<string, { learnset?: Record<string, unknown> }>
const latestLearnsets = championsMod.Learnsets as Learnsets

/**
 * Each mod's learnsets, keyed by species ID, to look in first to last. An older Regulation's mod
 * holds only the learnsets it changes and inherits the rest from `champions`.
 */
export const modLearnsets: Record<ChampionsMod, Learnsets[]> = {
  champions: [latestLearnsets],
  championsregmb: [championsRegMbMod.Learnsets as Learnsets, latestLearnsets],
}

type Species = ReturnType<(typeof modDexes)[ChampionsMod]['species']['get']>

/**
 * The moves a species can learn in a mod's data, or undefined if the data has none for it. A Mega
 * or other battle-only form, and a cosmetic form such as a Vivillon pattern, has no learnset of its
 * own and learns what the form it comes from learns.
 */
export function learnsetOf(
  mod: ChampionsMod,
  species: Species,
): Record<string, unknown> | undefined {
  const dex = modDexes[mod]
  const forms = [species.id, species.changesFrom, species.baseSpecies].filter((form) => form)
  for (const form of forms) {
    const id = dex.species.get(form!).id
    for (const learnsets of modLearnsets[mod]) {
      const learnset = learnsets[id]?.learnset
      if (learnset) return learnset
    }
  }
  return undefined
}

interface DexEntry {
  id: string
  name: string
  exists: boolean
  isNonstandard?: string | null
  /** Set on a form that exists only in battle, to the form(s) it changes from (Meloetta-Pirouette, Terapagos-Terastal, ...). */
  battleOnly?: string | string[]
}

// Showdown keeps data for every game in the mod and marks what isn't in Champions as
// non-standard ("Past", "Future", "CAP", ...). Only entries without that mark are in the game.
// This says nothing about legality in a Regulation, which `legality.ts` judges (ADR 18).
function inChampions(entry: DexEntry): Named | undefined {
  if (!entry.exists || entry.isNonstandard) return undefined
  // A battle-only form carries no mark of its own, so it is in Champions only if the form it
  // changes from is (Floette-Mega from Floette-Eternal), which ends at the base species.
  if (entry.battleOnly && !battleSourceInChampions(entry.battleOnly)) {
    return undefined
  }
  return { id: entry.id, name: entry.name }
}

function battleSourceInChampions(battleOnly: string | string[]): boolean {
  return [battleOnly].flat().some((name) => champions.species(name) !== undefined)
}

/** The first mod that has the entry, so a name from any Regulation counts as in Champions. */
function inAnyMod(lookUp: (modDex: typeof dex) => DexEntry): Named | undefined {
  for (const modDex of allDexes) {
    const named = inChampions(lookUp(modDex))
    if (named) return named
  }
  return undefined
}

/**
 * Look-ups by name or ID, across every Regulation (ADR 18). Like Showdown, they ignore case and
 * punctuation (`rotom wash`, `Rotom-Wash` and `rotomwash` are the same) and follow Showdown's
 * aliases.
 */
export const champions = {
  species: (name: string) => inAnyMod((modDex) => modDex.species.get(name)),
  item: (name: string) => inAnyMod((modDex) => modDex.items.get(name)),
  ability: (name: string) => inAnyMod((modDex) => modDex.abilities.get(name)),
  move: (name: string) => inAnyMod((modDex) => modDex.moves.get(name)),
  nature: (name: string): Named | undefined => {
    const nature = dex.natures.get(name)
    return nature.exists ? { id: nature.id, name: nature.name } : undefined
  },
}

export type ChampionsKind = keyof typeof champions

// Each kind with its article, for messages like "is not an item in Pokémon Champions".
const KIND_NOUNS: Record<ChampionsKind, string> = {
  species: 'a Pokémon',
  item: 'an item',
  ability: 'an ability',
  move: 'a move',
  nature: 'a Stat Alignment',
}

/** The message for a name the Champions data doesn't recognize. */
export function unknownName(kind: ChampionsKind, name: string): string {
  return `"${name}" is not ${KIND_NOUNS[kind]} in Pokémon Champions.`
}

/** The display name for a stored ID, falling back to the ID if the data doesn't have it. */
export function displayName(kind: ChampionsKind, id: string): string {
  return champions[kind](id)?.name ?? id
}

function table(entries: (modDex: typeof dex) => readonly DexEntry[]): NamesTable {
  const names: NamesTable = {}
  for (const modDex of allDexes) {
    for (const entry of entries(modDex)) {
      const named = inChampions(entry)
      if (named) names[named.id] ??= named.name
    }
  }
  return names
}

let names: ChampionsNames | undefined

function abilitiesBySpecies(): Record<string, string[]> {
  const abilities: Record<string, string[]> = {}
  for (const species of allDexes.flatMap((modDex) => modDex.species.all())) {
    if (!inChampions(species) || abilities[species.id]) continue
    const own = Object.values(species.abilities).map((ability) => champions.ability(ability)?.id)
    abilities[species.id] = [...new Set(own.filter((id) => id !== undefined))]
  }
  return abilities
}

function baseStatsBySpecies(corrections: readonly BalanceCorrection[]): Record<string, BaseStats> {
  const baseStats: Record<string, BaseStats> = {}
  for (const species of allDexes.flatMap((modDex) => modDex.species.all())) {
    if (inChampions(species)) {
      baseStats[species.id] ??= correctedBaseStats(species.id, species.baseStats, corrections)
    }
  }
  return baseStats
}

/** A Showdown type name (`Fire`) as one of the 18 type IDs; it throws on any other. */
function typeId(name: string): TypeId {
  const id = name.toLowerCase()
  if (!typeName(id)) throw new Error(`"${name}" is not one of the 18 types.`)
  return id as TypeId
}

function typesBySpecies(): Record<string, TypeId[]> {
  const types: Record<string, TypeId[]> = {}
  for (const species of allDexes.flatMap((modDex) => modDex.species.all())) {
    if (inChampions(species)) types[species.id] ??= species.types.map(typeId)
  }
  return types
}

/** Every move in any Regulation, each once, as the latest mod that has it gives it. */
function inChampionsMoves() {
  const moves = new Map<string, ReturnType<typeof dex.moves.get>>()
  for (const move of allDexes.flatMap((modDex) => modDex.moves.all())) {
    if (inChampions(move) && !moves.has(move.id)) moves.set(move.id, move)
  }
  return [...moves.values()]
}

function moveTypes(): Record<string, TypeId> {
  return Object.fromEntries(inChampionsMoves().map((move) => [move.id, typeId(move.type)]))
}

// Showdown gives a move whose power varies, or that deals fixed damage, a base power of 0, and a
// move that never misses an accuracy of `true`.
function powerAndAccuracy(
  corrections: readonly BalanceCorrection[],
): Record<string, MovePowerAccuracy> {
  return Object.fromEntries(
    inChampionsMoves()
      .filter((move) => move.category !== 'Status')
      .map((move) => {
        const { power, accuracy } = correctedMoveNumbers(move, corrections)
        return [
          move.id,
          { power: power > 0 ? power : null, accuracy: accuracy === true ? null : accuracy },
        ]
      }),
  )
}

/**
 * The names list for pickers: every species and form, move, item and ability in any Regulation,
 * keyed by Showdown ID, each species' or form's own abilities, base stats and types, and each
 * move's type, power and accuracy. About 31 KB gzipped, against about 900 KB for the full data.
 * Base stats, power and accuracy carry the Balance corrections. Built once, on first use; tests
 * pass their own corrections and get a fresh list.
 */
export function championsNames(
  corrections: readonly BalanceCorrection[] = BALANCE_CORRECTIONS,
): ChampionsNames {
  const build = (): ChampionsNames => ({
    species: table((modDex) => modDex.species.all()),
    moves: table((modDex) => modDex.moves.all()),
    items: table((modDex) => modDex.items.all()),
    abilities: table((modDex) => modDex.abilities.all()),
    abilitiesBySpecies: abilitiesBySpecies(),
    baseStats: baseStatsBySpecies(corrections),
    typesBySpecies: typesBySpecies(),
    moveTypes: moveTypes(),
    powerAndAccuracy: powerAndAccuracy(corrections),
  })
  if (corrections !== BALANCE_CORRECTIONS) return build()
  names ??= build()
  return names
}

/**
 * What @pkmn's data has for a Balance correction's field, read as the names list reads it (the
 * first mod that has the species or move), or undefined when Champions has no such species or
 * move. The expiry test compares it with `from` and `to`.
 */
export function upstreamValue(correction: BalanceCorrection): number | true | undefined {
  for (const modDex of allDexes) {
    if ('species' in correction) {
      const species = modDex.species.get(correction.species)
      if (species.id === correction.species && inChampions(species)) {
        return species.baseStats[correction.field]
      }
    } else {
      const move = modDex.moves.get(correction.move)
      if (move.id === correction.move && inChampions(move)) {
        return targetedValue(correction, moveNumbers(move))
      }
    }
  }
  return undefined
}

/**
 * What @pkmn's data has for a Regulation correction's move or ability, in the correction's mod.
 * The expiry test checks that @pkmn still allows it there.
 */
export function upstreamRegulationEntry(correction: RegulationCorrection): UpstreamEntry {
  const modDex = modDexes[correction.mod]
  return correction.kind === 'move'
    ? modDex.moves.get(correction.id)
    : modDex.abilities.get(correction.id)
}
