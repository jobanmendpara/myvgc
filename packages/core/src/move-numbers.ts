// Keeps a move's text true to its numbers (DEV-374). When the Champions data changes a move's
// secondary chance or accuracy before its text, the one number the text states is rewritten from
// the data; anything this can't settle is left for a test to catch and a `MOVE_CORRECTIONS` entry
// to fix. Pure functions of (text, chances, accuracy), so a correction MyVGC makes to the data
// for a Balance patch can run before them unchanged.

/**
 * A percentage the text gives as a secondary chance: "30% chance", or the shortDesc shorthand
 * "30% burn.", "50% psn.", "30% paralyze.", "30% confusion.", "100% confuse", "30% flinch.",
 * "100% -1 Def.", "100% +1 Spe.".
 */
const STATED_CHANCE = /\b(\d+)%(?= chance\b| (?:burn|psn|paralyze|confus|flinch|[-+]\d))/g

/**
 * The move's own accuracy, where a text states it: Thunder's and Hurricane's "accuracy remains at
 * 70%", and the OHKO moves' "(user's level - target's level + 30)%". Thunder's "accuracy is 50%"
 * in sun is not the move's own, so it is never matched.
 */
const STATED_ACCURACY = /(?<=\baccuracy remains at |\btarget's level \+ )(\d+)(?=\)?%)/g

/**
 * Sheer Cold's accuracy, which its text gives as a formula with two numbers: "X is 30 if the user
 * is an Ice type and 20 otherwise". The first is the move's own accuracy, so it is checked; the
 * second isn't in the data, so neither is rewritten and a stale one needs a `MOVE_CORRECTIONS`
 * entry.
 */
const STATED_ICE_ACCURACY = /\bX is (\d+)(?= if the user is an Ice type\b)/g

const numbersIn = (text: string, pattern: RegExp) =>
  [...text.matchAll(pattern)].map((match) => Number(match[1]))

/** The chance of each of a move's secondary effects, a boost to the user included. */
export function secondaryChances(move: {
  secondaries?: readonly { chance?: number }[] | null
}): number[] {
  return (move.secondaries ?? [])
    .map(({ chance }) => chance)
    .filter((chance) => chance !== undefined)
}

/**
 * The text with its stated numbers rewritten from the data: the one secondary chance, when the
 * text states exactly one and the move has exactly one, and every stated accuracy, when the move
 * has a numeric accuracy.
 */
export function trueToNumbers(
  text: string,
  chances: readonly number[],
  accuracy: number | true,
): string {
  let fresh = text
  if (chances.length === 1 && numbersIn(text, STATED_CHANCE).length === 1) {
    fresh = fresh.replace(STATED_CHANCE, `${chances[0]}%`)
  }
  if (typeof accuracy === 'number') fresh = fresh.replace(STATED_ACCURACY, String(accuracy))
  return fresh
}

/**
 * Why a text disagrees with its move's numbers, or undefined if it agrees. A text must state the
 * move's secondary chances (in any order), or none if every one is certain (100); a move with no
 * secondary chance must state none. A stated accuracy must be the move's.
 */
export function staleNumbers(
  text: string,
  chances: readonly number[],
  accuracy: number | true,
): string | undefined {
  const stated = numbersIn(text, STATED_CHANCE)
  const sorted = (numbers: readonly number[]) => [...numbers].sort((a, b) => a - b).join(', ')
  if (stated.length ? sorted(stated) !== sorted(chances) : chances.some((c) => c !== 100)) {
    return `states chances [${sorted(stated)}] but the data has [${sorted(chances)}]`
  }
  const wrong = [STATED_ACCURACY, STATED_ICE_ACCURACY]
    .flatMap((pattern) => numbersIn(text, pattern))
    .filter((number) => number !== accuracy)
  if (wrong.length) {
    return `states accuracy ${wrong.join(', ')}% but the data has ${accuracy === true ? 'never misses' : `${accuracy}%`}`
  }
  return undefined
}
