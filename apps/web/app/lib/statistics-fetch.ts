import { type StatisticsView, statisticsViewSchema } from '@myvgc/core/schema'

/**
 * The User's Statistics for these filters, checked against the shared schema: a body that
 * doesn't fit throws, so the query fails instead of the page breaking on it.
 */
export async function fetchStatistics(query: Record<string, unknown>): Promise<StatisticsView> {
  return statisticsViewSchema.parse(await $fetch('/api/statistics', { query }))
}
