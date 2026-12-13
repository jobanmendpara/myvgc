import { type Calendar, isOnCalendar } from '@myvgc/core'
import { asc, sql } from 'drizzle-orm'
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

/** What `db.transaction` hands its callback. */
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]

/**
 * The one key every calendar edit locks on, so edits to the calendar take turns. Any number works
 * as long as no other advisory lock in the app uses it; 716 is the issue that added the lock.
 */
const CALENDAR_LOCK = 716

/**
 * Runs an edit that checks the calendar's rules and then writes, one Admin at a time. It opens a
 * transaction, takes a Postgres advisory lock that lasts until the transaction ends, and loads
 * the calendar afterwards, so a check sees every edit that finished before it. `work` must read
 * and write through the `tx` it is given: a query on `db` waits for the transaction and, on
 * PGlite, never finishes. A database error aborts the transaction, so catch one around this call,
 * not inside `work`.
 */
export function withCalendarLock<T>(
  db: Database,
  work: (tx: Transaction, calendar: Calendar) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${CALENDAR_LOCK})`)
    return work(tx, await loadCalendar(tx))
  })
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
 * the calendar. The foreign key is the final check. The message says why, as a change kept on a
 * device shows it when it is refused: usually an Admin renamed or deleted the Regulation since
 * the device last had the calendar.
 */
export async function unknownRegulation<E extends { Variables: CalendarVariables }>(
  c: Context<E>,
  name: string | undefined,
): Promise<Response | undefined> {
  if (name === undefined || isOnCalendar(await c.get('calendar')(), name)) return undefined
  return invalid(c, [
    {
      path: ['regulation'],
      message: `Regulation ${name} isn’t on this install’s calendar: an Admin may have renamed or deleted it. Choose another Regulation.`,
    },
  ])
}
