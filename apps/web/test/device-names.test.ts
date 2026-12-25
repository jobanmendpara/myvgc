import type { ChampionsNames } from '@myvgc/core/schema'
import { QueryClient, QueryObserver } from '@tanstack/vue-query'
import { FetchError } from 'ofetch'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NAMES_STORAGE_KEY } from '../app/lib/device-names'

const DAY = 24 * 60 * 60 * 1000

const names = (protect: string): ChampionsNames =>
  ({
    species: {},
    removedSpecies: {},
    moves: { protect },
    items: {},
    abilities: {},
    abilitiesBySpecies: {},
    baseStats: {},
    typesBySpecies: {},
    moveTypes: {},
    powerAndAccuracy: {},
  }) as unknown as ChampionsNames
const today = names('Protect')
const tomorrow = names('Protect (new)')

const noSignal = () => Promise.reject(new FetchError('fetch failed'))

/**
 * Opens the app as a page load does (the module reads the device's copy once per load) and
 * returns the names list once the query has settled.
 */
async function openApp(fetchNames: () => Promise<ChampionsNames>) {
  vi.resetModules()
  const { namesQuery } = await import('../app/lib/device-names')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const observer = new QueryObserver(client, namesQuery(fetchNames))
  const unsubscribe = observer.subscribe(() => {})
  await vi.waitFor(() => expect(observer.getCurrentResult().isFetching).toBe(false))
  unsubscribe()
  return observer.getCurrentResult().data
}

/** Writes a copy to the device as an older release of the app saved it. */
function saveCopy(dataVersion: string | undefined, saved: ChampionsNames) {
  localStorage.setItem(
    NAMES_STORAGE_KEY,
    JSON.stringify({ savedAt: Date.now(), dataVersion, names: saved }),
  )
}

beforeEach(() => {
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('The names list on the device', () => {
  it('is used without asking the server for a day', async () => {
    await openApp(async () => today)
    const fetchNames = vi.fn(async () => tomorrow)

    expect(await openApp(fetchNames)).toEqual(today)
    expect(fetchNames).not.toHaveBeenCalled()
  })

  it('is fetched again at once when it was saved under another data version', async () => {
    saveCopy('an older release', today)
    const fetchNames = vi.fn(async () => tomorrow)

    expect(await openApp(fetchNames)).toEqual(tomorrow)
    expect(fetchNames).toHaveBeenCalledOnce()
    expect(await openApp(noSignal)).toEqual(tomorrow)
  })

  it('is fetched again at once when it was saved before data versions', async () => {
    saveCopy(undefined, today)

    expect(await openApp(async () => tomorrow)).toEqual(tomorrow)
  })

  it('stays in use under another data version when the server can’t be reached', async () => {
    saveCopy('an older release', today)

    expect(await openApp(noSignal)).toEqual(today)
  })

  it('is refreshed once it is a day old', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      await openApp(async () => today)
      vi.advanceTimersByTime(DAY)

      expect(await openApp(async () => tomorrow)).toEqual(tomorrow)
    } finally {
      vi.useRealTimers()
    }
  })
})
