import { sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { compress } from 'hono/compress'
import { type AuthOptions, type SessionUser, createAuth, withClientAddress } from './auth'
import type { Database } from './db/types'
import {
  type CalendarView,
  type Health,
  calendarRegulation,
  championsNames,
  championsPokedex,
  currentRegulation,
  today,
} from '@myvgc/core'
import { type CalendarVariables, calendarMiddleware } from './calendar'
import { accountRoutes } from './routes/account'
import { adminRoutes } from './routes/admin'
import { calendarAdminRoutes } from './routes/calendar-admin'
import { type ImageReading, teamReadingRoutes } from './routes/team-reading'
import { teamRoutes } from './routes/teams'
import { dashboardRoutes } from './routes/dashboard'
import { dataRoutes } from './routes/data'
import { type GameDataSettings, gameDataRoutes } from './routes/game-data'
import { noteEntryRoutes } from './routes/note-entries'
import { opponentRoutes } from './routes/opponents'
import { roundRoutes } from './routes/rounds'
import { statisticsRoutes } from './routes/statistics'
import { teamsheetAttachmentRoutes } from './routes/teamsheet-attachment'
import { tournamentRoutes } from './routes/tournaments'
import { mountWeb } from './static'
import type { FileStorage } from './storage'

export interface AppOptions {
  db: Database
  auth: Omit<AuthOptions, 'db'>
  /** Where uploaded files are kept (ADR 27). */
  storage: FileStorage
  /** Folder holding the generated web app. Leave out to serve only the API. */
  webDir?: string
  /** Reading Teams from images (ADR 24). Leave out when no model provider is set up. */
  imageReading?: ImageReading
  /**
   * The Release version this build is, without the `v` (such as `0.3.8`): null or left out for a
   * build with no release tag. `GET /api/health` and the Admin page's Game data section both
   * report it.
   */
  releaseVersion?: string | null
  /**
   * What the Admin page's Game data section reports beyond the data itself: the Balance
   * corrections in force (`BALANCE_CORRECTIONS` unless a test injects its own).
   */
  gameData?: GameDataSettings
}

export type AppEnv = { Variables: { user: SessionUser } & CalendarVariables }

// Routes under /api that work without a session.
const PUBLIC_API = ['/api/health', '/api/auth']

export function createApp({
  db,
  auth: authOptions,
  storage,
  webDir,
  imageReading,
  releaseVersion = null,
  gameData,
}: AppOptions): Hono<AppEnv> {
  const auth = createAuth({ db, ...authOptions })
  const app = new Hono<AppEnv>()

  // API responses go out gzipped when the client accepts it, so the names list and other large
  // JSON reach the web app small (ADR 17). Types that don't shrink, such as a Teamsheet
  // attachment's PDF, are sent as they are.
  app.use('/api/*', compress({ encoding: 'gzip' }))
  app.use('/api/*', calendarMiddleware(db))

  // Public, and carries the Release version so the web app can show it in Settings; the 503 body
  // carries it too. The shape is `healthSchema` in packages/core.
  app.get('/api/health', async (c) => {
    try {
      await db.execute(sql`select 1`)
      return c.json({ status: 'ok', version: releaseVersion } satisfies Health)
    } catch (error) {
      console.error('Health check failed:', error)
      return c.json({ status: 'error', version: releaseVersion } satisfies Health, 503)
    }
  })

  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(withClientAddress(c)))

  // Everything else under /api needs a session. Unknown /api routes also answer 401 to
  // logged-out callers, so they can't probe which routes exist.
  app.use('/api/*', async (c, next) => {
    if (PUBLIC_API.some((path) => c.req.path === path || c.req.path.startsWith(`${path}/`))) {
      return next()
    }
    const session = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!session) return c.json({ error: 'Not logged in' }, 401)
    c.set('user', session.user)
    return next()
  })

  app.get('/api/me', (c) => {
    const { id, name, email, role, username } = c.get('user')
    return c.json({ id, name, email, role, username: username ?? null })
  })

  app.route('/api/account', accountRoutes(db))
  app.route('/api/admin', adminRoutes(db))
  app.route('/api/admin', calendarAdminRoutes(db))
  app.route('/api/admin', gameDataRoutes(releaseVersion, gameData))
  app.route('/api/teams/read', teamReadingRoutes(db, imageReading))
  app.route('/api/teams', teamRoutes(db))
  app.route('/api/tournaments/:tournamentId/rounds', roundRoutes(db))
  app.route('/api/tournaments/:tournamentId/teamsheet', teamsheetAttachmentRoutes(db, storage))
  app.route('/api/tournaments', tournamentRoutes(db, storage))
  app.route('/api/opponents', opponentRoutes(db))
  app.route('/api/note-entries', noteEntryRoutes(db))
  app.route('/api/dashboard', dashboardRoutes(db))
  app.route('/api/statistics', statisticsRoutes(db))
  app.route('/api', dataRoutes(db))

  // The install's Seasons and Regulation dates, from the database (ADR 39), with "today" as the
  // server's day.
  app.get('/api/calendar', async (c) => {
    const on = today()
    const calendar = await c.var.calendar()
    const view: CalendarView = {
      today: on,
      currentRegulation: currentRegulation(calendar, on),
      regulations: calendar.regulations.map(calendarRegulation),
      seasons: [...calendar.seasons],
    }
    return c.json(view)
  })

  // The names list for pickers (ADR 17). The web app caches it on the device, so pickers work
  // with no signal, and never loads Showdown's full data. Stored values stay Showdown IDs (ADR 14).
  app.get('/api/names', (c) => c.json(championsNames()))

  // The Pokédex's details (ADR 17): descriptions, move fields, weights, forms and learnsets. A
  // second download the web app keeps on the device beside the names list, so the Pokédex and
  // detail tooltips work with no signal. About 78 KB gzipped.
  app.get('/api/pokedex', (c) => c.json(championsPokedex()))

  app.notFound((c) =>
    c.req.path.startsWith('/api') ? c.json({ error: 'Not found' }, 404) : c.text('Not found', 404),
  )

  if (webDir) mountWeb(app, webDir)

  return app
}
