import { and, asc, eq, ilike, isNull, ne, or } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { user } from '../db/schema'
import type { Database } from '../db/types'
import { type Role, SUPERADMIN_USERNAME, isSuperadmin, requireSuperadmin } from '../roles'
import { invalid, notFound, readBody } from './helpers'

const MAX_USERS = 50

const listQuery = z.object({
  /** Only the Users with this role. Today that is `admin`, the only filter the Admin page needs. */
  role: z.enum(['admin']).optional(),
  q: z.string().trim().max(320).default(''),
  limit: z.coerce.number().int().min(1).max(MAX_USERS).default(MAX_USERS),
  /** How many to skip, for the next page of the list. */
  offset: z.coerce.number().int().min(0).default(0),
})

const roleBody = z.object({ role: z.enum(['admin', 'user']) })

/** A User as the Superadmin sees them: no other account data. */
const toView = (row: { id: string; email: string; role: string | null }) => ({
  id: row.id,
  email: row.email,
  role: (row.role === 'admin' ? 'admin' : 'user') satisfies Role,
})

// `%` and `_` in a search are themselves, not wildcards.
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`)

const notTheSuperadmin = or(isNull(user.username), ne(user.username, SUPERADMIN_USERNAME))

/**
 * Granting and revoking the Admin role (ADR 38), mounted at /api/admin behind the session
 * middleware. Only the Superadmin gets past `requireSuperadmin`. The calendar routes beside these
 * (`calendar-admin.ts`) are open to any Admin, so the check goes on these paths only.
 */
export function adminRoutes(db: Database) {
  return (
    new Hono<AppEnv>()
      .use('/users', requireSuperadmin)
      .use('/users/*', requireSuperadmin)
      // The Users other than the Superadmin, by email, whose email contains `q` (and, with
      // `role=admin`, who are Admins), a page at a time.
      .get('/users', async (c) => {
        const query = listQuery.safeParse(c.req.query())
        if (!query.success) return invalid(c, query.error.issues)
        const { role, q, limit, offset } = query.data
        const rows = await db
          .select({ id: user.id, email: user.email, role: user.role })
          .from(user)
          .where(
            and(
              notTheSuperadmin,
              role ? eq(user.role, role) : undefined,
              q ? ilike(user.email, `%${escapeLike(q)}%`) : undefined,
            ),
          )
          .orderBy(asc(user.email))
          .limit(limit)
          .offset(offset)
        return c.json({ users: rows.map(toView) })
      })
      // Grants (`admin`) or revokes (`user`) the Admin role. The Superadmin's own row can't change.
      .put('/users/:id/role', async (c) => {
        const input = await readBody(c, roleBody)
        if (!input.ok) return input.response
        const [row] = await db
          .select({ id: user.id, username: user.username })
          .from(user)
          .where(eq(user.id, c.req.param('id')))
        if (!row) return notFound(c)
        if (isSuperadmin(row)) return c.json({ error: "The Superadmin's role can't change." }, 403)
        const [updated] = await db
          .update(user)
          .set({ role: input.data.role })
          .where(eq(user.id, row.id))
          .returning({ id: user.id, email: user.email, role: user.role })
        return c.json(toView(updated!))
      })
  )
}
