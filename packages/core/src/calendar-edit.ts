import { z } from 'zod'
import type { Calendar, CalendarDate, RegulationPeriod, Season } from './calendar'
import { regulationSchema } from './team'

// The rules for an Admin's edits to the install's calendar (DEV-433, ADR 38 and 39). Each rule
// takes the calendar as it is and a proposed change, and returns the problems, so the API only
// loads, checks and saves.

const calendarDate = z.iso.date('Use a date such as 2026-09-19.')

/** An end left out, or sent as null, means "until the next one starts". */
const optionalEnd = calendarDate.nullish().transform((end) => end ?? undefined)

/**
 * The name the dashboard's Regulation filter uses for every Regulation, so a Regulation can't
 * take it.
 */
export const ALL_REGULATIONS = 'all'

/** A Regulation as an Admin adds or changes it. */
export const regulationEditSchema = z.object({
  name: regulationSchema.refine((name) => name.toLowerCase() !== ALL_REGULATIONS, {
    message: `A Regulation can’t be called “${ALL_REGULATIONS}”.`,
  }),
  start: calendarDate,
  end: optionalEnd,
})

export type RegulationEdit = z.output<typeof regulationEditSchema>

/** The earliest and latest year a Season may end in. */
export const MIN_SEASON_YEAR = 2000
export const MAX_SEASON_YEAR = 2999

/** A Season as an Admin adds or changes it: the year it ends in becomes its id. */
export const seasonEditSchema = z.object({
  year: z
    .number('Enter the year the Season ends, such as 2027.')
    .int('Enter the year the Season ends, such as 2027.')
    .min(MIN_SEASON_YEAR, `Enter a year from ${MIN_SEASON_YEAR} to ${MAX_SEASON_YEAR}.`)
    .max(MAX_SEASON_YEAR, `Enter a year from ${MIN_SEASON_YEAR} to ${MAX_SEASON_YEAR}.`),
  start: calendarDate,
  end: optionalEnd,
  partial: z.boolean().default(false),
})

export type SeasonEdit = z.output<typeof seasonEditSchema>

/** A Season's name, derived from the year it ends in. */
export const seasonName = (year: string | number) => `${year} Season`

/** The Season a `SeasonEdit` saves. */
export const seasonFromEdit = ({ year, start, end, partial }: SeasonEdit): Season => ({
  id: String(year),
  name: seasonName(year),
  start,
  ...(end ? { end } : {}),
  partial,
})

/**
 * Something wrong with a proposed edit. `taken` means the name or year clashes with another
 * entry (a 409); anything else is a mistake in the edit itself (a 400).
 */
export interface CalendarProblem {
  field: 'name' | 'year' | 'start' | 'end'
  message: string
  taken?: true
}

interface Period {
  label: string
  start: CalendarDate
  end?: CalendarDate
}

/**
 * The problems with putting `proposed` among `others`: an end before its start, a start another
 * entry has, or an overlap with the entry before or after it. An end left out runs until the next
 * one starts, and gaps are allowed.
 */
function periodProblems(others: readonly Period[], proposed: Omit<Period, 'label'>) {
  const problems: CalendarProblem[] = []
  if (proposed.end !== undefined && proposed.end < proposed.start) {
    problems.push({ field: 'end', message: 'The end can’t come before the start.' })
  }
  const sameStart = others.find((other) => other.start === proposed.start)
  if (sameStart) {
    problems.push({ field: 'start', message: `${sameStart.label} starts on that day too.` })
    return problems
  }
  const before = others.filter((other) => other.start < proposed.start).at(-1)
  const after = others.find((other) => other.start > proposed.start)
  if (before?.end !== undefined && before.end >= proposed.start) {
    problems.push({
      field: 'start',
      message: `This overlaps ${before.label}, which runs until ${before.end}.`,
    })
  }
  if (after && proposed.end !== undefined && proposed.end >= after.start) {
    problems.push({
      field: 'end',
      message: `This overlaps ${after.label}, which starts on ${after.start}.`,
    })
  }
  return problems
}

const byStart = <T extends { start: CalendarDate }>(entries: readonly T[]) =>
  [...entries].sort((a, b) => a.start.localeCompare(b.start))

/**
 * The problems with adding a Regulation, or with changing the one named `replacing` (which may
 * rename it). A rename is always allowed unless another Regulation has the name.
 */
export function regulationEditProblems(
  calendar: Calendar,
  edit: RegulationEdit,
  replacing?: string,
): CalendarProblem[] {
  const others = byStart(calendar.regulations.filter((p) => p.regulation !== replacing))
  const problems: CalendarProblem[] = []
  if (others.some((p) => p.regulation === edit.name)) {
    problems.push({
      field: 'name',
      message: `There is already a Regulation called ${edit.name}.`,
      taken: true,
    })
  }
  const periods = others.map((p) => ({ label: p.regulation, start: p.start, end: p.end }))
  return [...problems, ...periodProblems(periods, edit)]
}

/** The Regulation a `RegulationEdit` saves. */
export const regulationFromEdit = ({ name, start, end }: RegulationEdit): RegulationPeriod => ({
  regulation: name,
  start,
  ...(end ? { end } : {}),
})

/** The problems with adding a Season, or with changing the one whose id is `replacing`. */
export function seasonEditProblems(
  calendar: Calendar,
  edit: SeasonEdit,
  replacing?: string,
): CalendarProblem[] {
  const others = byStart(calendar.seasons.filter((s) => s.id !== replacing))
  const problems: CalendarProblem[] = []
  if (others.some((s) => s.id === String(edit.year))) {
    problems.push({
      field: 'year',
      message: `There is already a Season ending in ${edit.year}.`,
      taken: true,
    })
  }
  const periods = others.map((s) => ({ label: s.name, start: s.start, end: s.end }))
  return [...problems, ...periodProblems(periods, edit)]
}

/** How many records use a Regulation. */
export interface RegulationUse {
  teams: number
  tournaments: number
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

/**
 * Why a Regulation can't be deleted, or undefined when it can: it must be on the calendar, unused
 * by any Team or Tournament, and not the last one.
 */
export function regulationDeleteProblem(
  calendar: Calendar,
  name: string,
  use: RegulationUse,
): string | undefined {
  if (use.teams > 0 || use.tournaments > 0) {
    const parts = [
      ...(use.teams > 0 ? [count(use.teams, 'Team')] : []),
      ...(use.tournaments > 0 ? [count(use.tournaments, 'Tournament')] : []),
    ]
    return `Used by ${parts.join(' and ')}.`
  }
  if (calendar.regulations.every((p) => p.regulation === name)) {
    return 'The calendar needs at least one Regulation.'
  }
  return undefined
}
