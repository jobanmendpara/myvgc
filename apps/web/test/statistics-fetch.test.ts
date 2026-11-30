import { type StatisticsView, statistics } from '@myvgc/core/schema'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchStatistics } from '../app/lib/statistics-fetch'

const view: StatisticsView = {
  filters: {
    regulation: 'M-C',
    season: null,
    from: null,
    to: null,
    eventTier: [],
    setting: null,
    team: null,
  },
  statistics: statistics([]),
}

/** Stands in for the API's GET /api/statistics by stubbing Nuxt's global `$fetch`. */
function answerStatistics(body: unknown): { query: unknown }[] {
  const asked: { query: unknown }[] = []
  vi.stubGlobal('$fetch', async (url: string, options: { query: unknown }) => {
    expect(url).toBe('/api/statistics')
    asked.push({ query: options.query })
    return body
  })
  return asked
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Fetching Statistics', () => {
  it('returns a body the schema accepts unchanged, asking with the filters', async () => {
    const asked = answerStatistics(structuredClone(view))
    expect(await fetchStatistics({ regulation: 'M-C' })).toStrictEqual(view)
    expect(asked).toEqual([{ query: { regulation: 'M-C' } }])
  })

  it('fails on a body without bring rates rather than returning it', async () => {
    const withoutBringRates: Partial<StatisticsView['statistics']> = { ...view.statistics }
    delete withoutBringRates.bringRates
    answerStatistics({ ...view, statistics: withoutBringRates })
    await expect(fetchStatistics({})).rejects.toThrow()
  })
})
