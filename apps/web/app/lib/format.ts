// Display helpers shared by the Tournament, Opponent, dashboard and Statistics pages.
import {
  type Counted,
  type CountedRound,
  ROUND_RESULT_LABELS,
  TOP_CUT_STAGE_LABELS,
  type Regulation,
  type RoundView,
} from '@myvgc/core/schema'

/**
 * A record's Regulation, such as "Reg M-D". One made with no signal before the device ever had the
 * calendar has none until the server fills it in (MYVGC-717), and says so.
 */
export const regulationLabel = (regulation: Regulation) =>
  regulation ? `Reg ${regulation}` : 'Regulation set when synced'

/** A Round's place in its Tournament, such as "Round 3" or "Top 8". */
export const roundLabel = (r: Pick<RoundView, 'phase' | 'roundNumber' | 'stage'>) =>
  r.phase === 'swiss' ? `Round ${r.roundNumber}` : TOP_CUT_STAGE_LABELS[r.stage!]

/** A Round's result, with its Game score when there is one, such as "Win 2-1". */
export const roundOutcome = (r: Pick<RoundView, 'result' | 'gameScore'>) =>
  r.gameScore
    ? `${ROUND_RESULT_LABELS[r.result]} ${r.gameScore.won}-${r.gameScore.lost}`
    : ROUND_RESULT_LABELS[r.result]

/** A Round or Game behind a Statistics row, ready to list. */
export interface CountedItem extends Pick<Counted, 'game'> {
  key: string
  round: CountedRound
  result: string
  /** On a bring-rate row: "Brought" or "Not brought". */
  brought?: string
}

/**
 * The Rounds or Games behind a Statistics row, as listed: each with its Round, its Game number
 * when it is a Game, its result, such as "Win 2-1" for a Round or "Loss" for a Game, and on a
 * bring-rate row whether the species was Brought.
 */
export function countedListing(
  counted: Counted[],
  rounds: Record<string, CountedRound>,
): CountedItem[] {
  return counted.flatMap(({ round: id, game, brought }): CountedItem[] => {
    const round = rounds[id]
    if (!round) return []
    if (game === undefined) return [{ key: id, round, game, result: roundOutcome(round) }]
    const result = round.games.find((g) => g.number === game)?.result
    return [
      {
        key: `${id}-${game}`,
        round,
        game,
        result: result ? ROUND_RESULT_LABELS[result] : '',
        ...(brought === undefined ? {} : { brought: brought ? 'Brought' : 'Not brought' }),
      },
    ]
  })
}

const dayMonthYear = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const dayMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

// Calendar days have no time zone, so they are read and written as UTC to stay on the same day.
const asDate = (day: string) => new Date(`${day}T00:00:00Z`)

/** A Tournament's dates, such as "19 Sept 2026" or "19 Sept – 20 Sept 2026". */
export function formatDates(start: string, end?: string | null): string {
  if (!end || end === start) return dayMonthYear.format(asDate(start))
  const sameYear = start.slice(0, 4) === end.slice(0, 4)
  const from = sameYear ? dayMonth.format(asDate(start)) : dayMonthYear.format(asDate(start))
  return `${from} – ${dayMonthYear.format(asDate(end))}`
}

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`
}

/** A rate as a whole percentage, such as "67%", or a dash when there is none. */
export const percent = (rate: number | null) => (rate === null ? '—' : `${Math.round(rate * 100)}%`)

const FRACTIONS: Record<number, string> = { 0.5: '½', 0.25: '¼' }

/** A damage multiplier as the glossary writes Type matchups, such as "4×", "½×" or "0×". */
export const multiplierLabel = (multiplier: number) => `${FRACTIONS[multiplier] ?? multiplier}×`

/** Below this many Rounds, Games or Tournaments a rate is an early read, and the page says so. */
export const SMALL_SAMPLE = { played: 10, tournaments: 3 } as const
export const isSmallSample = (played: number) => played > 0 && played < SMALL_SAMPLE.played
