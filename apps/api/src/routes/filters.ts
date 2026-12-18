import { ALL_REGULATIONS, type AppliedFilters, applyDashboardFilters, today } from '@myvgc/core'
import { and, eq, gte, inArray, lte } from 'drizzle-orm'
import type { Context } from 'hono'
import type { AppEnv } from '../app'
import { tournament } from '../db/schema'

// The dashboard's filters, shared by the dashboard and Statistics.

/** The filters as they arrive in the query string, unparsed. */
export const filterQuery = (c: Context<AppEnv>) => ({
  ...c.req.query(),
  eventTier: c.req.queries('eventTier') ?? [],
})

/**
 * Parsed filters applied with the install's calendar as of the server's today, or nothing if
 * there is no such Season.
 */
export const applyFilters = async (
  c: Context<AppEnv>,
  input: Parameters<typeof applyDashboardFilters>[0],
) => applyDashboardFilters(input, await c.var.calendar(), today())

export const NO_SEASON = [{ path: ['season'], message: 'There is no such Season.' }]

/** The User's Tournaments that the filters keep. */
export const filteredTournaments = (ownerId: string, filters: AppliedFilters) =>
  and(
    eq(tournament.ownerId, ownerId),
    filters.regulation === ALL_REGULATIONS
      ? undefined
      : eq(tournament.regulation, filters.regulation),
    filters.from ? gte(tournament.startDate, filters.from) : undefined,
    filters.to ? lte(tournament.startDate, filters.to) : undefined,
    filters.eventTier.length ? inArray(tournament.eventTier, filters.eventTier) : undefined,
    filters.setting ? eq(tournament.online, filters.setting === 'online') : undefined,
  )
