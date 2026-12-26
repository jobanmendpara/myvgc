import type { PGlite } from '@electric-sql/pglite'
import type { Hono } from 'hono'
import { type AppEnv, createApp } from '../src/app'
import { type Auth, createAuth } from '../src/auth'
import type { GameDataSettings } from '../src/routes/game-data'
import type { ImageReading } from '../src/routes/team-reading'
import type { Database } from '../src/db/types'
import { createTestDb } from './db'

export const APP_URL = 'http://localhost:3000'

export interface TestApp {
  app: Hono<AppEnv>
  db: Database
  client: PGlite
  /** Better Auth on the same database, for what only server-side code does, such as setting up
   * the Superadmin. */
  auth: Auth
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** A query builder that waits `ms` before it runs, however many methods are chained on it. */
function delayed<T extends object>(builder: T, ms: number): T {
  return new Proxy(builder, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target)
      if (prop === 'then' && typeof value === 'function') {
        return (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
          sleep(ms).then(() => value.call(target, resolve, reject))
      }
      if (typeof value !== 'function') return value
      return (...args: unknown[]) => {
        const result = value.apply(target, args)
        return typeof result === 'object' && result !== null ? delayed(result, ms) : result
      }
    },
  })
}

/**
 * The database with every insert, update and delete held back by `ms`, inside a transaction too.
 * PGlite answers one query at a time, so without this two overlapping requests never overlap:
 * the delay opens the window a real Postgres has between a request's checks and its write.
 */
function withSlowWrites(db: Database, ms: number): Database {
  return new Proxy(db, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target)
      if (typeof value !== 'function') return value
      if (prop === 'insert' || prop === 'update' || prop === 'delete') {
        return (...args: unknown[]) => delayed(value.apply(target, args), ms)
      }
      if (prop === 'transaction') {
        return (work: (tx: Database) => Promise<unknown>, ...rest: unknown[]) =>
          value.call(target, (tx: Database) => work(withSlowWrites(tx, ms)), ...rest)
      }
      return value.bind(target)
    },
  })
}

/** The app on a fresh in-process Postgres with migrations applied. */
export async function createTestApp(
  options: {
    allowSignups?: boolean
    webDir?: string
    rateLimit?: boolean
    imageReading?: ImageReading
    gameData?: GameDataSettings
    /** The Release version the app reports; null or left out for a build with no release tag. */
    releaseVersion?: string | null
    /** The Environment's name; null or left out for an install without one. */
    environment?: string | null
    /** Holds every write the app makes back by this many milliseconds, to test races. `db` stays
     * undelayed, for setting up and reading back. */
    slowWritesMs?: number
  } = {},
): Promise<TestApp> {
  const { db, client } = await createTestDb()
  const authOptions = {
    secret: 'test-secret-that-is-at-least-32-characters-long',
    appUrl: APP_URL,
    allowSignups: options.allowSignups ?? true,
    rateLimit: options.rateLimit,
  }
  const app = createApp({
    db: options.slowWritesMs ? withSlowWrites(db, options.slowWritesMs) : db,
    webDir: options.webDir,
    imageReading: options.imageReading,
    gameData: options.gameData,
    releaseVersion: options.releaseVersion,
    environment: options.environment,
    auth: authOptions,
  })
  return { app, db, client, auth: createAuth({ db, ...authOptions }) }
}

/** Sends a request the way the web app does, from the app's own origin, with an optional JSON body. */
export function send(
  app: Hono<AppEnv>,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  options: { body?: unknown; cookie?: string } = {},
) {
  return app.request(path, {
    method,
    headers: {
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      origin: APP_URL,
      ...(options.cookie ? { cookie: options.cookie } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
}

export const post = (app: Hono<AppEnv>, path: string, body: unknown, cookie?: string) =>
  send(app, 'POST', path, { body, cookie })
export const patch = (app: Hono<AppEnv>, path: string, body: unknown, cookie?: string) =>
  send(app, 'PATCH', path, { body, cookie })
export const put = (app: Hono<AppEnv>, path: string, body: unknown, cookie?: string) =>
  send(app, 'PUT', path, { body, cookie })
export const get = (app: Hono<AppEnv>, path: string, cookie?: string) =>
  send(app, 'GET', path, { cookie })
export const del = (app: Hono<AppEnv>, path: string, cookie?: string) =>
  send(app, 'DELETE', path, { cookie })

/** The cookie header to send back, built from a response's Set-Cookie headers. */
export function cookieFrom(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ')
}

export async function signUp(app: Hono<AppEnv>, email: string, password = 'correct horse battery') {
  const res = await post(app, '/api/auth/sign-up/email', {
    email,
    password,
    name: email.split('@')[0],
  })
  return { res, cookie: cookieFrom(res) }
}

export async function me(app: Hono<AppEnv>, cookie: string) {
  return app.request('/api/me', { headers: { cookie } })
}

/** A response's JSON body, untyped, for reading fields in assertions. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function json(res: Response): Promise<any> {
  return res.json()
}
