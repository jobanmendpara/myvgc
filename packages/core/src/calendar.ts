import type { AgeDivision } from './player-details'
import type { Regulation } from './team'

// Seasons and Regulation dates are set on each install and stored in its database (ADR 39). The
// API loads them into a `Calendar` and passes it in, as it does today's date, which keeps
// everything here pure. Dates are calendar days written as YYYY-MM-DD, so they compare correctly
// as strings.

/** A calendar day, such as `2026-09-09`. */
export type CalendarDate = string

export interface RegulationPeriod {
  regulation: Regulation
  start: CalendarDate
  /** The last day it is in force. Left out until it is announced. */
  end?: CalendarDate
}

export interface Season {
  /** The year it ends in, such as `2027`. */
  id: string
  name: string
  start: CalendarDate
  /** The last day of its Worlds. Left out until it is announced. */
  end?: CalendarDate
  /** Only part of the Season was played in Champions. */
  partial: boolean
}

/** An install's Regulations and Seasons, each oldest first by start. */
export interface Calendar {
  regulations: readonly RegulationPeriod[]
  seasons: readonly Season[]
}

/** A Regulation as `/api/calendar` lists it. */
export interface CalendarRegulation extends RegulationPeriod {
  /** Whether MyVGC has rules for it (`REGULATION_MODS` maps it to a mod). */
  checked: boolean
}

/** What `/api/calendar` answers: the install's calendar, with the server's today. */
export interface CalendarView {
  today: CalendarDate
  currentRegulation: Regulation
  regulations: CalendarRegulation[]
  seasons: Season[]
}

/** A Regulation with whether MyVGC has rules for it, as `/api/calendar` lists it. */
export const calendarRegulation = (period: RegulationPeriod): CalendarRegulation => ({
  ...period,
  checked: modOf(period.regulation) !== null,
})

/**
 * The calendar as it was when this release was built, which the web app uses until it reads the
 * calendar only from `/api/calendar`. The API never reads it, and neither does the migration that
 * seeds the database, which holds its own copy of these values.
 */
export const BUNDLED_CALENDAR: Calendar = {
  regulations: [
    { regulation: 'M-A', start: '2026-04-08', end: '2026-06-16' },
    { regulation: 'M-B', start: '2026-06-17', end: '2026-09-08' },
    { regulation: 'M-C', start: '2026-09-09', end: '2026-12-01' },
    { regulation: 'M-D', start: '2026-12-02', end: '2027-03-02' },
  ],
  seasons: [
    // Champions came out on 2026-04-08, partway through the 2026 Season.
    { id: '2026', name: '2026 Season', start: '2026-04-08', end: '2026-08-30', partial: true },
    { id: '2027', name: '2027 Season', start: '2026-08-31', partial: false },
  ],
}

/** A Showdown mod holding one Regulation's rules. */
export type ChampionsMod = 'champions' | 'championsregmb'

/**
 * The mod that holds each Regulation's rules, by name, or null for one MyVGC has no rules for
 * (ADR 18). A name that isn't here has no rules either, such as one an Admin added before a
 * release maps it. `champions` always holds the latest Regulation, so a new one moves this map in
 * the same release.
 */
export const REGULATION_MODS: Readonly<Record<string, ChampionsMod | null>> = {
  'M-A': null,
  'M-B': 'championsregmb',
  'M-C': 'champions',
  // No rules until @pkmn ships M-D's data, when it takes `champions` and M-C gets its own (DEV-430).
  'M-D': null,
}

/** The mod holding a Regulation's rules, or null when MyVGC has none for it. */
export const modOf = (regulation: Regulation): ChampionsMod | null =>
  Object.hasOwn(REGULATION_MODS, regulation) ? REGULATION_MODS[regulation]! : null

/** The names of the calendar's Regulations, oldest first. */
export const regulationNames = (calendar: Calendar): Regulation[] =>
  calendar.regulations.map((period) => period.regulation)

/** Whether a Regulation is on the calendar, so a Team or Tournament may be tagged with it. */
export const isOnCalendar = (calendar: Calendar, regulation: Regulation): boolean =>
  calendar.regulations.some((period) => period.regulation === regulation)

const covers = (period: { start: CalendarDate; end?: CalendarDate }, date: CalendarDate) =>
  date >= period.start && (period.end === undefined || date <= period.end)

/**
 * The Regulation in force on a day. On a day no period covers, the latest Regulation that has
 * started applies, until the next one starts. Days before the first Regulation get the first.
 */
export function regulationOn(calendar: Calendar, date: CalendarDate): Regulation {
  const { regulations } = calendar
  const period =
    regulations.find((p) => covers(p, date)) ??
    regulations.findLast((p) => date >= p.start) ??
    regulations[0]
  if (!period) throw new Error('The calendar has no Regulations.')
  return period.regulation
}

/** The current Regulation: the one in force on `today`. */
export const currentRegulation = (calendar: Calendar, today: CalendarDate): Regulation =>
  regulationOn(calendar, today)

/** The Season a day falls in. Days no Season covers, such as before Champions, are in none. */
export function seasonOf(calendar: Calendar, date: CalendarDate): Season | undefined {
  return calendar.seasons.find((season) => covers(season, date))
}

/**
 * The Age Division someone born on `dateOfBirth` plays in for a Season (ADR 26). Play! Pokémon
 * goes by birth year alone: Juniors are born 12 or fewer years before the year the Season ends,
 * Seniors 13 to 16 years before, and Masters 17 or more.
 */
export function ageDivisionIn(dateOfBirth: CalendarDate, season: Season): AgeDivision {
  const yearsBeforeSeasonEnds = Number(season.id) - Number(dateOfBirth.slice(0, 4))
  if (yearsBeforeSeasonEnds <= 12) return 'Junior'
  if (yearsBeforeSeasonEnds <= 16) return 'Senior'
  return 'Masters'
}

/** Today's date where the code runs, as a calendar day. */
export function today(now = new Date()): CalendarDate {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
