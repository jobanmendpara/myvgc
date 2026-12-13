import {
  type CalendarProblem,
  calendarRegulation,
  regulationDeleteProblem,
  regulationEditProblems,
  regulationEditSchema,
  regulationFromEdit,
  seasonEditProblems,
  seasonEditSchema,
  seasonFromEdit,
} from '@myvgc/core'
import { count, eq, or } from 'drizzle-orm'
import type { Context } from 'hono'
import { Hono } from 'hono'
import type { AppEnv } from '../app'
import { regulation, season, team, tournament } from '../db/schema'
import type { Database } from '../db/types'
import { loadCalendar, withCalendarLock } from '../calendar'
import { requireAdmin } from '../roles'
import {
  clash,
  deleted,
  foreignKeyViolation,
  invalid,
  notFound,
  readBody,
  uniqueViolation,
} from './helpers'

/**
 * The answer for an edit the rules in `@myvgc/core` find problems with: 409 when the name or year
 * is taken, otherwise 400. Undefined when there are none.
 */
function refuse(c: Context, problems: CalendarProblem[]): Response | undefined {
  const issues = problems.map(({ field, message }) => ({ path: [field], message }))
  const [first, ...rest] = issues
  if (!first) return undefined
  return problems.some((problem) => problem.taken) ? clash(c, [first, ...rest]) : invalid(c, issues)
}

const nameTaken = (c: Context, name: string) =>
  clash(c, [{ path: ['name'], message: `There is already a Regulation called ${name}.` }])

const yearTaken = (c: Context, year: number) =>
  clash(c, [{ path: ['year'], message: `There is already a Season ending in ${year}.` }])

/**
 * The install's calendar as an Admin edits it (ADR 38 and 39, DEV-433), mounted at /api/admin
 * behind the session middleware. An Admin or the Superadmin gets past `requireAdmin`. The rules
 * live in `@myvgc/core`; the foreign keys carry a rename onto Teams and Tournaments and keep a
 * Regulation in use from being deleted.
 */
export function calendarAdminRoutes(db: Database) {
  /** How many Teams and Tournaments use a Regulation, a Tournament's Team snapshot included, read
   * through `q`: the open transaction, or `db` once it has ended. */
  async function regulationUse(q: Database, name: string) {
    const [[teams], [tournaments]] = await Promise.all([
      q.select({ n: count() }).from(team).where(eq(team.regulation, name)),
      q
        .select({ n: count() })
        .from(tournament)
        .where(or(eq(tournament.regulation, name), eq(tournament.teamRegulation, name))),
    ])
    return { teams: teams?.n ?? 0, tournaments: tournaments?.n ?? 0 }
  }

  const regulationView = (row: typeof regulation.$inferSelect) =>
    calendarRegulation({
      regulation: row.name,
      start: row.start,
      ...(row.end ? { end: row.end } : {}),
    })

  const seasonView = ({ end, ...row }: typeof season.$inferSelect) => ({
    ...row,
    ...(end ? { end } : {}),
  })

  return (
    new Hono<AppEnv>()
      .use('/regulations', requireAdmin)
      .use('/regulations/*', requireAdmin)
      .use('/seasons', requireAdmin)
      .use('/seasons/*', requireAdmin)

      // Each edit that checks the calendar's rules runs under `withCalendarLock`, so two Admins
      // saving at once take turns and the second is checked against the first's result. The unique
      // and foreign keys stay as the last check, and an error from them aborts the transaction, so
      // the catch sits around it.
      .post('/regulations', async (c) => {
        const input = await readBody(c, regulationEditSchema)
        if (!input.ok) return input.response
        const { regulation: name, start, end } = regulationFromEdit(input.data)
        try {
          return await withCalendarLock(db, async (tx, calendar) => {
            const refused = refuse(c, regulationEditProblems(calendar, input.data))
            if (refused) return refused
            const [row] = await tx
              .insert(regulation)
              .values({ name, start, end: end ?? null })
              .returning()
            return c.json(regulationView(row!), 201)
          })
        } catch (error) {
          if (uniqueViolation(error)) return nameTaken(c, name)
          throw error
        }
      })

      // Changes a Regulation's dates, and renames it when the name differs. A rename carries over
      // to every Team and Tournament through `ON UPDATE CASCADE`.
      .put('/regulations/:name', async (c) => {
        const current = c.req.param('name')
        const input = await readBody(c, regulationEditSchema)
        if (!input.ok) return input.response
        const { regulation: name, start, end } = regulationFromEdit(input.data)
        try {
          return await withCalendarLock(db, async (tx, calendar) => {
            if (!calendar.regulations.some((p) => p.regulation === current)) return notFound(c)
            const refused = refuse(c, regulationEditProblems(calendar, input.data, current))
            if (refused) return refused
            const [row] = await tx
              .update(regulation)
              .set({ name, start, end: end ?? null })
              .where(eq(regulation.name, current))
              .returning()
            if (!row) return notFound(c)
            return c.json(regulationView(row))
          })
        } catch (error) {
          if (uniqueViolation(error)) return nameTaken(c, name)
          throw error
        }
      })

      // Deletes a Regulation no Team or Tournament uses, unless it is the last one.
      .delete('/regulations/:name', async (c) => {
        const name = c.req.param('name')
        try {
          return await withCalendarLock(db, async (tx, calendar) => {
            if (!calendar.regulations.some((p) => p.regulation === name)) return notFound(c)
            const use = await regulationUse(tx, name)
            const problem = regulationDeleteProblem(calendar, name, use)
            if (problem) return c.json({ error: problem, ...use }, 409)
            await tx.delete(regulation).where(eq(regulation.name, name))
            return deleted(c)
          })
        } catch (error) {
          // A Team or Tournament took it up since the counts were read.
          if (!foreignKeyViolation(error)) throw error
          const now = await regulationUse(db, name)
          const message =
            regulationDeleteProblem(await loadCalendar(db), name, now) ??
            'This Regulation is in use.'
          return c.json({ error: message, ...now }, 409)
        }
      })

      .post('/seasons', async (c) => {
        const input = await readBody(c, seasonEditSchema)
        if (!input.ok) return input.response
        const { end, ...values } = seasonFromEdit(input.data)
        try {
          return await withCalendarLock(db, async (tx, calendar) => {
            const refused = refuse(c, seasonEditProblems(calendar, input.data))
            if (refused) return refused
            const [row] = await tx
              .insert(season)
              .values({ ...values, end: end ?? null })
              .returning()
            return c.json(seasonView(row!), 201)
          })
        } catch (error) {
          if (uniqueViolation(error)) return yearTaken(c, input.data.year)
          throw error
        }
      })

      // Changes a Season, including the year it ends in, which is its id. Nothing refers to a
      // Season by its id, so this is always allowed. New dates may move Tournaments between
      // Seasons, which is accepted (DEV-433).
      .put('/seasons/:id', async (c) => {
        const current = c.req.param('id')
        const input = await readBody(c, seasonEditSchema)
        if (!input.ok) return input.response
        const { end, ...values } = seasonFromEdit(input.data)
        try {
          return await withCalendarLock(db, async (tx, calendar) => {
            if (!calendar.seasons.some((s) => s.id === current)) return notFound(c)
            const refused = refuse(c, seasonEditProblems(calendar, input.data, current))
            if (refused) return refused
            const [row] = await tx
              .update(season)
              .set({ ...values, end: end ?? null })
              .where(eq(season.id, current))
              .returning()
            if (!row) return notFound(c)
            return c.json(seasonView(row))
          })
        } catch (error) {
          if (uniqueViolation(error)) return yearTaken(c, input.data.year)
          throw error
        }
      })

      .delete('/seasons/:id', async (c) => {
        await db.delete(season).where(eq(season.id, c.req.param('id')))
        return deleted(c)
      })
  )
}
