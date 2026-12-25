import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { getConnInfo } from '@hono/node-server/conninfo'
import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { admin, username } from 'better-auth/plugins'
import type { Context } from 'hono'
import * as schema from './db/schema'
import type { Database } from './db/types'
import { type Role, isSuperadmin } from './roles'

export interface AuthOptions {
  db: Database
  secret: string
  /** The address people use to reach the app, such as http://localhost:3000. */
  appUrl: string
  /** When false, sign-up is refused, except for the very first account (ADR 5). */
  allowSignups: boolean
  /** Rate limiting is on in production; tests turn it on to check it. */
  rateLimit?: boolean
}

// Where the app tells Better Auth the address of the client's connection. A client can't set
// it: `withClientAddress` replaces whatever arrives under this name.
const CLIENT_ADDRESS_HEADER = 'x-myvgc-client-address'

/**
 * The request with the address of the connection it came on, so rate limiting can tell clients
 * apart when nothing in front of the app sets `X-Forwarded-For` (DEV-72). Without it, every
 * client shares one limit.
 */
export function withClientAddress(c: Context): Request {
  const headers = new Headers(c.req.raw.headers)
  headers.delete(CLIENT_ADDRESS_HEADER)
  const address = (() => {
    try {
      return getConnInfo(c).remote.address
    } catch {
      // Not served by Node, as when tests call the app directly.
      return undefined
    }
  })()
  if (address) headers.set(CLIENT_ADDRESS_HEADER, address)
  return new Request(c.req.raw, { headers })
}

// The admin plugin stays only for its `role` column and its banned-User check (ADR 38). Every
// endpoint it adds is closed, even to an Admin: our own routes check the role instead.
const adminPlugin = admin()
const ADMIN_PLUGIN_PATHS = Object.values(adminPlugin.endpoints).map((endpoint) => endpoint.path)

// The username plugin is on only so the Superadmin can sign in as `superadmin` (ADR 38). Only
// server-side code sets a username (`superadmin-account.ts`), so nobody else has one, and nobody
// can ask which usernames exist.
const usernamePlugin = username({ immutableUsername: true, displayUsername: false })
const CLOSED_USERNAME_PATHS = ['/is-username-available']

// The login form signs in by username with any value that has no `@`, so a mistyped email lands
// here too. A wrong username or password (401) and a value that could never be a username (422,
// "Username is invalid") both answer with this (MYVGC-711).
const FAILED_USERNAME_SIGN_IN = {
  code: 'INVALID_USERNAME_OR_PASSWORD',
  message: 'Invalid email, username or password',
}

// The HTTP paths where Better Auth would take a username from the request body.
const PATHS_THAT_SET_A_USERNAME = ['/sign-up/email', '/update-user']

export function createAuth({ db, secret, appUrl, allowSignups, rateLimit }: AuthOptions) {
  // Whether anyone other than the Superadmin has an account, so creating the Superadmin on an
  // empty install leaves the first-account Admin to the first real sign-up (ADR 38). There is
  // at most one Superadmin, so two rows are enough to tell.
  const hasUsers = async () => {
    const rows = await db.select().from(schema.user).limit(2)
    return rows.some((row) => !isSuperadmin(row))
  }

  return betterAuth({
    secret,
    baseURL: appUrl,
    basePath: '/api/auth',
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    // Email verification and password reset need SMTP, which is optional (ADR 7) and out of
    // this slice, so accounts are usable as soon as they're created.
    emailAndPassword: { enabled: true, autoSignIn: true },
    plugins: [adminPlugin, usernamePlugin],
    disabledPaths: [...ADMIN_PLUGIN_PATHS, ...CLOSED_USERNAME_PATHS],
    rateLimit: { enabled: rateLimit },
    // A reverse proxy's `X-Forwarded-For` names the client; without one, the connection does.
    advanced: { ipAddress: { ipAddressHeaders: ['x-forwarded-for', CLIENT_ADDRESS_HEADER] } },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // No request sets a username, `superadmin` or any other, so the Superadmin can't be
        // signed up or taken over over HTTP. (A `usernameValidator` can't do this: Better Auth
        // runs it on sign-in too, where `superadmin` must pass.)
        if (
          PATHS_THAT_SET_A_USERNAME.includes(ctx.path) &&
          (ctx.body?.username !== undefined || ctx.body?.displayUsername !== undefined)
        ) {
          throw new APIError('BAD_REQUEST', { message: "A username can't be set." })
        }
        if (ctx.path === '/sign-up/email' && !allowSignups && (await hasUsers())) {
          throw new APIError('FORBIDDEN', { message: 'Sign-ups are turned off on this install.' })
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== '/sign-in/username') return
        const { returned } = ctx.context
        if (returned instanceof APIError && [401, 422].includes(returned.statusCode)) {
          // Better Auth keeps the failed request's status, so only the body changes.
          throw new APIError(returned.status, FAILED_USERNAME_SIGN_IN)
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          // The first account on an install becomes an Admin (ADRs 5 and 38); the Superadmin
          // never counts as it. Two sign-ups at the same instant on a brand-new install could
          // both see an empty table; that window is accepted for now.
          before: async (user) => {
            const { username } = user as { username?: string | null }
            const firstAccount = !isSuperadmin({ username }) && !(await hasUsers())
            const role: Role = firstAccount ? 'admin' : 'user'
            return { data: { ...user, role } }
          },
        },
      },
    },
  })
}

export type Auth = ReturnType<typeof createAuth>
export type SessionUser = Auth['$Infer']['Session']['user']
