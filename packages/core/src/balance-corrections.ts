// Balance corrections (ADR 33): a Balance patch's numbers, set by hand over Showdown's data until
// @pkmn publishes them. Each one records what @pkmn has now (`from`) and the patched number
// (`to`), and a test checks it against @pkmn's data, so it fails once @pkmn catches up and the
// correction is removed in the bump that brings the patch. `docs/wiki/patch-day.md` says how to
// write one. The auto-release workflow watches this file by its path: don't rename it.
import type { StatId } from './build'
import type { BaseStats } from './stat-values'

/** The move fields a Balance correction can set, in Showdown's numbers. */
export type CorrectedMoveField = 'power' | 'accuracy' | 'pp' | 'priority' | 'chance'

/** Sentences to swap in a move's text: [what @pkmn's text says, what it should say]. */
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
 * PP (the Pokédex shows Champions' PP worked out from it), and `chance` a secondary effect's
 * chance. Accuracy is a percentage: a move that never misses can't be corrected.
 */
export interface MoveBalanceCorrection {
  move: string
  field: CorrectedMoveField
  /** For `chance` on a move with more than one secondary effect (the Fangs): which, from 0. */
  secondary?: number
  from: number
  to: number
  /**
   * Text the one-percentage rule can't rewrite (two chances, an effect with no number). Each
   * throws when @pkmn's text no longer says the stale sentence.
   */
  shortDesc?: TextSwap
  desc?: TextSwap
}

export type BalanceCorrection = SpeciesBalanceCorrection | MoveBalanceCorrection

/** Empty until a Balance patch arrives before @pkmn publishes it. */
export const BALANCE_CORRECTIONS: readonly BalanceCorrection[] = []

/** A species' or form's base stats with its Balance corrections. */
export function correctedBaseStats(
  species: string,
  baseStats: BaseStats,
  corrections: readonly BalanceCorrection[],
): BaseStats {
  const corrected = { ...baseStats }
  for (const correction of corrections) {
    if ('species' in correction && correction.species === species) {
      corrected[correction.field] = correction.to
    }
  }
  return corrected
}

/** The numbers of a move that a Balance correction can set, as Showdown's data holds them. */
export interface MoveNumbers {
  power: number
  /** A percentage, or `true` for a move that never misses. */
  accuracy: number | true
  pp: number
  priority: number
  /** Each secondary effect's chance, in Showdown's order; undefined for one with none. */
  chances: (number | undefined)[]
}

/** The parts of a Showdown move that `moveNumbers` reads. */
export interface ShowdownMove {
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
    chances: (move.secondaries ?? []).map((secondary) => secondary.chance),
  }
}

/**
 * Which secondary effect a chance correction sets: the one it names, or the move's only one. It
 * throws when that is unclear, so a wrong entry fails every test that builds the data.
 */
function secondaryIndex(correction: MoveBalanceCorrection, chances: unknown[]): number {
  const index = correction.secondary ?? (chances.length === 1 ? 0 : undefined)
  if (index === undefined || index >= chances.length) {
    throw new Error(
      `The Balance correction for ${correction.move}'s chance must name one of its ${chances.length} secondary effects.`,
    )
  }
  return index
}

/** A move's numbers with its Balance corrections. */
export function correctedMoveNumbers(
  move: ShowdownMove,
  corrections: readonly BalanceCorrection[],
): MoveNumbers {
  const numbers = moveNumbers(move)
  for (const correction of movesCorrections(move.id, corrections)) {
    if (correction.field === 'chance') {
      numbers.chances[secondaryIndex(correction, numbers.chances)] = correction.to
    } else {
      numbers[correction.field] = correction.to
    }
  }
  return numbers
}

function movesCorrections(
  move: string,
  corrections: readonly BalanceCorrection[],
): MoveBalanceCorrection[] {
  return corrections.filter(
    (correction): correction is MoveBalanceCorrection =>
      'move' in correction && correction.move === move,
  )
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
  for (const { shortDesc, desc } of movesCorrections(move, corrections)) {
    if (shortDesc) corrected.shortDesc = replacing(corrected.shortDesc, ...shortDesc)
    if (desc) corrected.desc = replacing(corrected.desc, ...desc)
  }
  return corrected
}

/** What @pkmn's data has for a correction's field, or undefined when it has no such thing. */
export type UpstreamValue = (correction: BalanceCorrection) => number | true | undefined

/** The number a correction sets, as @pkmn's data holds it for one species' or move's numbers. */
export function correctedField(
  correction: BalanceCorrection,
  numbers: BaseStats | MoveNumbers,
): number | true | undefined {
  if ('species' in correction) return (numbers as BaseStats)[correction.field]
  const move = numbers as MoveNumbers
  if (correction.field !== 'chance') return move[correction.field]
  return move.chances[secondaryIndex(correction, move.chances)]
}

function correctionName(correction: BalanceCorrection): string {
  const what = 'species' in correction ? correction.species : correction.move
  const secondary =
    'move' in correction && correction.secondary !== undefined
      ? ` (secondary effect ${correction.secondary})`
      : ''
  return `${what} ${correction.field}${secondary} ${correction.from} → ${correction.to}`
}

/**
 * Whether a correction still has work to do, given @pkmn's value: undefined when @pkmn still has
 * `from`, or the reason the test fails.
 */
export function expiryProblem(
  correction: BalanceCorrection,
  upstream: number | true | undefined,
): string | undefined {
  const name = correctionName(correction)
  if (upstream === correction.from) return undefined
  if (upstream === correction.to) {
    return `${name}: @pkmn has this now: remove the correction.`
  }
  if (upstream === undefined) {
    return `${name}: @pkmn's data has no such species or move.`
  }
  return `${name}: @pkmn disagrees with this correction (it has ${upstream}): decide which is right.`
}

/** Every correction that no longer has work to do, each with its reason. */
export function balanceCorrectionProblems(
  corrections: readonly BalanceCorrection[],
  upstream: UpstreamValue,
): string[] {
  return corrections.flatMap((correction) => {
    let value: number | true | undefined
    try {
      value = upstream(correction)
    } catch (error) {
      return [`${correctionName(correction)}: ${(error as Error).message}`]
    }
    return expiryProblem(correction, value) ?? []
  })
}
