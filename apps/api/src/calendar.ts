import { type Calendar, isOnCalendar } from '@myvgc/core'
import { asc } from 'drizzle-orm'
import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { regulation, season } from './db/schema'
import type { Database } from './db/types'
import { invalid } from './routes/helpers'

/** The install's calendar as the database holds it (ADR 39). */
export async function loadCalendar(db: Database): Promise<Calendar> {
  const [regulations, seasons] = await Promise.all([
    db.select().from(regulation).orderBy(asc(regulation.start)),
    db.select().from(season).orderBy(asc(season.start)),
  ])
  return {
    regulations: regulations.map(({ name, start, end }) => ({
      regulation: name,
      start,
      ...(end ? { end } : {}),
    })),
    seasons: seasons.map(({ end, ...rest }) => ({ ...rest, ...(end ? { end } : {}) })),
  }
}

export type CalendarVariables = { calendar: () => Promise<Calendar> }

/**
 * Gives each request `c.var.calendar()`, which loads the calendar the first time a route asks
 * and keeps it for the rest of that request only. Nothing is cached between requests, so an
 * Admin's edit shows on the next one, and containers running side by side can't disagree.
 */
export const calendarMiddleware = (db: Database) =>
  createMiddleware<{ Variables: CalendarVariables }>(async (c, next) => {
    let loaded: Promise<Calendar> | undefined
    c.set('calendar', () => (loaded ??= loadCalendar(db)))
    await next()
  })

/**
 * A 400 when a write names a Regulation the install's calendar lacks, or nothing when it is on
 * the calendar. The foreign key is the final check.
 */
export async function unknownRegulation<E extends { Variables: CalendarVariables }>(
  c: Context<E>,
  name: string | undefined,
): Promise<Response | undefined> {
  if (name === undefined || isOnCalendar(await c.get('calendar')(), name)) return undefined
  return invalid(c, [
    { path: ['regulation'], message: `Regulation ${name} isn’t on this install’s calendar.` },
  ])
}
