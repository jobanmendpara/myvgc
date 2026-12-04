// Balance corrections (ADR 36): a Balance patch's numbers, set by hand over Showdown's data until
// the Data bump that brings them (ADR 41). Each one records what the extracted data has now
// (`from`) and the patched number (`to`), and a test checks it against that data, so it fails once
// the data catches up and the correction is removed in the bump that brings the patch. `docs/wiki/patch-day.md` says how to
// write one. Keep this file's path: the auto-release planned in map DEV-363 watches it.
import type { StatId } from './build'
import { secondaryChances } from './move-numbers'
import type { BaseStats } from './stat-values'

/** The move fields a Balance correction can set, in Showdown's numbers. */
type CorrectedMoveField = 'power' | 'accuracy' | 'pp' | 'priority' | 'chance'

/** Sentences to swap in a move's text: [what the data's text says, what it should say]. */
type TextSwap = [stale: string, fresh: string]

/** A species' or form's base stat, by its Showdown ID. */
export interface SpeciesBalanceCorrection {
  species: string
  field: StatId
  from: number
  to: number
}

/**
 * One of a move's numbers, by its Showdown ID. `power` is Showdown's base power, `pp` the stored
 * PP, which Champions caps at 20 (the Pokédex shows Champions' PP worked out from it), and
 * `chance` a secondary effect's chance. Accuracy is a percentage: a move that never misses can't be corrected.
 */
export interface MoveBalanceCorrection {
  move: string
  field: CorrectedMoveField
  /**
   * For `chance` on a move with more than one secondary effect that has a chance (the Fangs):
   * which, from 0, in Showdown's order.
   */
  secondary?: number
  from: number
  to: number
  /**
   * Text the one-percentage rule can't rewrite (two chances, an effect with no number). Each
   * throws when the data's text no longer says the stale sentence.
   */
  shortDesc?: TextSwap
  desc?: TextSwap
}

export type BalanceCorrection = SpeciesBalanceCorrection | MoveBalanceCorrection

/** Empty until a Balance patch arrives before the Data bump that brings it. */
export const BALANCE_CORRECTIONS: readonly BalanceCorrection[] = []

/** What the extracted data has for a correction's field: a number, `true` for never misses, or nothing. */
type DataValue = number | true | undefined

const isSpecies = (correction: BalanceCorrection): correction is SpeciesBalanceCorrection =>
  'species' in correction

/** A species' or form's base stats with its Balance corrections. */
export function correctedBaseStats(
  species: string,
  baseStats: BaseStats,
  corrections: readonly BalanceCorrection[],
): BaseStats {
  const corrected = { ...baseStats }
  for (const correction of corrections) {
    if (isSpecies(correction) && correction.species === species) {
      corrected[correction.field] = correction.to
    }
  }
  return corrected
}

/** The numbers of a move that a Balance correction can set. */
export interface MoveNumbers {
  power: number
  /** A percentage, or `true` for a move that never misses. */
  accuracy: number | true
  pp: number
  priority: number
  /** The chance of each secondary effect that has one, in Showdown's order. */
  chances: number[]
}

/** The parts of a Showdown move that `moveNumbers` reads. */
interface ShowdownMove {
  id: string
  basePower: number
  accuracy: number | true
  pp: number
  priority: number
  secondaries?: readonly { chance?: number }[] | null
}

/** A move's numbers from Showdown's data. */
export function moveNumbers(move: ShowdownMove): MoveNumbers {
  return {
    power: move.basePower,
    accuracy: move.accuracy,
    pp: move.pp,
    priority: move.priority,
    chances: secondaryChances(move),
  }
}

/**
 * Which chance a chance correction sets: the one it names, or the move's only one. It throws when
 * that is unclear, so a wrong entry fails every test that builds the data.
 */
function chanceIndex(correction: MoveBalanceCorrection, chances: readonly number[]): number {
  const index = correction.secondary ?? (chances.length === 1 ? 0 : undefined)
  if (index === undefined || index >= chances.length) {
    throw new Error(
      `The Balance correction for ${correction.move}'s chance must name one of its ${chances.length} secondary effects with a chance.`,
    )
  }
  return index
}

function correctionsFor(
  move: string,
  corrections: readonly BalanceCorrection[],
): MoveBalanceCorrection[] {
  return corrections.filter(
    (correction): correction is MoveBalanceCorrection =>
      !isSpecies(correction) && correction.move === move,
  )
}

/** A move's numbers with its Balance corrections. */
export function correctedMoveNumbers(
  move: ShowdownMove,
  corrections: readonly BalanceCorrection[],
): MoveNumbers {
  const numbers = moveNumbers(move)
  for (const correction of correctionsFor(move.id, corrections)) {
    if (correction.field === 'chance') {
      numbers.chances[chanceIndex(correction, numbers.chances)] = correction.to
    } else {
      numbers[correction.field] = correction.to
    }
  }
  return numbers
}

/** Replaces one sentence, throwing if the text no longer has it. */
export function replacing(text: string, stale: string, fresh: string): string {
  if (!text.includes(stale)) throw new Error(`The description no longer says "${stale}".`)
  return text.replace(stale, fresh)
}

/** A move's text with its Balance corrections' replacement sentences. */
export function correctedMoveText<Text extends { shortDesc: string; desc: string }>(
  move: string,
  text: Text,
  corrections: readonly BalanceCorrection[],
): Text {
  const corrected = { ...text }
  for (const { shortDesc, desc } of correctionsFor(move, corrections)) {
    if (shortDesc) corrected.shortDesc = replacing(corrected.shortDesc, ...shortDesc)
    if (desc) corrected.desc = replacing(corrected.desc, ...desc)
  }
  return corrected
}

/** The value, in a move's numbers, of the field a move correction sets. */
export function targetedValue(
  correction: MoveBalanceCorrection,
  numbers: MoveNumbers,
): number | true {
  if (correction.field !== 'chance') return numbers[correction.field]
  return numbers.chances[chanceIndex(correction, numbers.chances)]!
}

function correctionName(correction: BalanceCorrection): string {
  const what = isSpecies(correction) ? correction.species : correction.move
  const secondary =
    !isSpecies(correction) && correction.secondary !== undefined
      ? ` (secondary effect ${correction.secondary})`
      : ''
  return `${what} ${correction.field}${secondary} ${correction.from} → ${correction.to}`
}

/**
 * Whether a correction still has work to do, given the extracted data's value: undefined when it
 * still has `from`, or the reason the test fails.
 */
function expiryProblem(correction: BalanceCorrection, upstream: DataValue): string | undefined {
  const name = correctionName(correction)
  if (upstream === correction.from) return undefined
  if (upstream === correction.to) {
    return `${name}: the Data bump has this now: remove the correction.`
  }
  if (upstream === undefined) {
    return `${name}: the extracted data has no such species or move.`
  }
  return `${name}: the Data bump disagrees with this correction: decide which is right. The data has ${upstream}.`
}

/** A key for the one number a correction sets, so two entries can't set the same one. */
function target(correction: BalanceCorrection): string {
  return isSpecies(correction)
    ? `species ${correction.species} ${correction.field}`
    : `move ${correction.move} ${correction.field} ${correction.secondary ?? ''}`
}

/**
 * Every correction that no longer has work to do, each with its reason, given what the extracted
 * data has for a correction's field. Two corrections to the same number are a problem too.
 */
export function balanceCorrectionProblems(
  corrections: readonly BalanceCorrection[],
  upstream: (correction: BalanceCorrection) => DataValue,
): string[] {
  const seen = new Set<string>()
  return corrections.flatMap((correction) => {
    const key = target(correction)
    if (seen.has(key)) return [`${correctionName(correction)}: another correction sets this too.`]
    seen.add(key)
    let value: DataValue
    try {
      value = upstream(correction)
    } catch (error) {
      return [`${correctionName(correction)}: ${(error as Error).message}`]
    }
    return expiryProblem(correction, value) ?? []
  })
}
