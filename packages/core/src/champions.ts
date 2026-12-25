import championsData from '../data/showdown/champions.json' with { type: 'json' }
import championsRegMbData from '../data/showdown/championsregmb.json' with { type: 'json' }
import championsRegMcData from '../data/showdown/championsregmc.json' with { type: 'json' }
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
import { type DexEntry, type DexMove, type ModDex, modDexesOf } from './showdown-dex'
import type { ExtractedSet } from './showdown-set'
import type { BaseStats } from './stat-values'

/** Each mod's data as extracted from Showdown (ADR 41), latest Regulation first. */
export const showdownSets: Record<ChampionsMod, ExtractedSet> = {
  champions: championsData as unknown as ExtractedSet,
  championsregmc: championsRegMcData as unknown as ExtractedSet,
  championsregmb: championsRegMbData as unknown as ExtractedSet,
}

/** The look-ups for each mod, latest Regulation first. Legality reads a Regulation's own. */
export const modDexes: Record<ChampionsMod, ModDex> = modDexesOf(showdownSets)
const dex = modDexes.champions
const allDexes = Object.values(modDexes)

// The extracted data marks what a mod doesn't have as non-standard, as Showdown does. This says
// nothing about legality in a Regulation, which `legality.ts` judges (ADR 18).
function inChampions(entry: DexEntry): Named | undefined {
  if (!entry.exists || entry.isNonstandard) return undefined
  return { id: entry.id, name: entry.name }
}

/** The first mod that has the entry, so a name from any Regulation counts as in Champions. */
function inAnyMod(lookUp: (modDex: ModDex) => DexEntry): Named | undefined {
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
  nature: (name: string): Named | undefined => inChampions(dex.natures.get(name)),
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

// Core accepted these battle-only forms as species until DEV-173, so a saved Pokémon build can
// still hold one. It keeps its name, but no picker or paste offers it.
const REMOVED_SPECIES: NamesTable = Object.fromEntries(
  [
    'meloettapirouette',
    'miniormeteor',
    'cramorantgulping',
    'cramorantgorging',
    'eiscuenoice',
    'ogerpontealtera',
    'ogerponwellspringtera',
    'ogerponhearthflametera',
    'ogerponcornerstonetera',
    'terapagosterastal',
  ].map((id) => [id, dex.species.get(id).name]),
)

/** The display name for a stored ID, falling back to the ID if the data doesn't have it. */
export function displayName(kind: ChampionsKind, id: string): string {
  const removed = kind === 'species' ? REMOVED_SPECIES[id] : undefined
  return champions[kind](id)?.name ?? removed ?? id
}

function table(entries: (modDex: ModDex) => readonly DexEntry[]): NamesTable {
  const names: NamesTable = {}
  for (const modDex of allDexes) {
    for (const entry of entries(modDex)) names[entry.id] ??= entry.name
  }
  return names
}

let names: ChampionsNames | undefined

function abilitiesBySpecies(): Record<string, string[]> {
  const abilities: Record<string, string[]> = {}
  for (const species of allDexes.flatMap((modDex) => modDex.species.all())) {
    if (abilities[species.id]) continue
    const own = Object.values(species.abilities).map((ability) => champions.ability(ability)?.id)
    abilities[species.id] = [...new Set(own.filter((id) => id !== undefined))]
  }
  return abilities
}

function baseStatsBySpecies(corrections: readonly BalanceCorrection[]): Record<string, BaseStats> {
  const baseStats: Record<string, BaseStats> = {}
  for (const species of allDexes.flatMap((modDex) => modDex.species.all())) {
    baseStats[species.id] ??= correctedBaseStats(species.id, species.baseStats, corrections)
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
    types[species.id] ??= species.types.map(typeId)
  }
  return types
}

/** Every move in any Regulation, each once, as the latest mod that has it gives it. */
function inChampionsMoves() {
  const moves = new Map<string, DexMove>()
  for (const move of allDexes.flatMap((modDex) => modDex.moves.all())) {
    if (!moves.has(move.id)) moves.set(move.id, move)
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
 * move's type, power and accuracy. About 31 KB gzipped, against about 510 KB for the full data.
 * Base stats, power and accuracy carry the Balance corrections. Built once, on first use; tests
 * pass their own corrections and get a fresh list.
 */
export function championsNames(
  corrections: readonly BalanceCorrection[] = BALANCE_CORRECTIONS,
): ChampionsNames {
  const build = (): ChampionsNames => ({
    species: table((modDex) => modDex.species.all()),
    removedSpecies: REMOVED_SPECIES,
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
 * What the extracted data has for a Balance correction's field, read as the names list reads it (the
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
 * What the extracted data has for a Regulation correction's move or ability, in the
 * correction's mod. The expiry test checks that the data still allows it there.
 */
export function upstreamRegulationEntry(correction: RegulationCorrection): UpstreamEntry {
  const modDex = modDexes[correction.mod]
  return correction.kind === 'move'
    ? modDex.moves.get(correction.id)
    : modDex.abilities.get(correction.id)
}
