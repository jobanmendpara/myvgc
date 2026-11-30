import type { Pokedex } from '@myvgc/core/schema'
import { QueryClient } from '@tanstack/vue-query'
import { IDBFactory } from 'fake-indexeddb'
import { FetchError } from 'ofetch'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetDevice } from '../app/lib/device-cache'
import { closeDeviceDatabase, deviceStore } from '../app/lib/device-database'
import { loadPokedex, POKEDEX_VERSION } from '../app/lib/device-pokedex'

const DAY = 24 * 60 * 60 * 1000

const pokedex = (shortDesc: string): Pokedex => ({
  species: {},
  moves: {
    protect: {
      category: 'Status',
      pp: 8,
      accuracy: null,
      priority: 4,
      target: 'self',
      contact: false,
      shortDesc,
      desc: shortDesc,
    },
  },
  items: {},
  abilities: {},
  learnsets: { moves: ['protect'], lists: [] },
})
const today = pokedex('Prevents moves from affecting the user this turn.')
const tomorrow = pokedex('Protects the user this turn.')

const noSignal = () => Promise.reject(new FetchError('fetch failed'))

/** What a reload does to the device database: the open connection goes, the data stays. */
const reload = () => closeDeviceDatabase()

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await closeDeviceDatabase()
  vi.stubGlobal('indexedDB', new IDBFactory())
})

afterEach(async () => {
  await closeDeviceDatabase()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('The Pokédex on the device', () => {
  it('is read after a reload with no network', async () => {
    expect(await loadPokedex(async () => today)).toEqual(today)
    await reload()

    expect(await loadPokedex(noSignal)).toEqual(today)
  })

  it('is used without asking the server for a day', async () => {
    await loadPokedex(async () => today)
    await reload()
    vi.advanceTimersByTime(DAY - 1000)
    const fetchPokedex = vi.fn(async () => tomorrow)

    expect(await loadPokedex(fetchPokedex)).toEqual(today)
    expect(fetchPokedex).not.toHaveBeenCalled()
  })

  it('is refreshed once it is a day old and the server can be reached', async () => {
    await loadPokedex(async () => today)
    vi.advanceTimersByTime(DAY)

    expect(await loadPokedex(async () => tomorrow)).toEqual(tomorrow)
    await reload()
    expect(await loadPokedex(noSignal)).toEqual(tomorrow)
  })

  it('stays in use when it is old and the server can’t be reached', async () => {
    await loadPokedex(async () => today)
    vi.advanceTimersByTime(30 * DAY)

    expect(await loadPokedex(noSignal)).toEqual(today)
  })

  it('fails like the fetch when there is no copy and no signal', async () => {
    await expect(loadPokedex(noSignal)).rejects.toThrow('fetch failed')
  })

  it('is fetched again at once when it was saved under another data version', async () => {
    await deviceStore('pokedex').set(POKEDEX_VERSION, {
      savedAt: Date.now(),
      dataVersion: 'an older release',
      pokedex: today,
    })
    const fetchPokedex = vi.fn(async () => tomorrow)

    expect(await loadPokedex(fetchPokedex)).toEqual(tomorrow)
    expect(fetchPokedex).toHaveBeenCalledOnce()
    await reload()
    expect(await loadPokedex(noSignal)).toEqual(tomorrow)
  })

  it('is fetched again at once when it was saved before data versions', async () => {
    await deviceStore('pokedex').set(POKEDEX_VERSION, { savedAt: Date.now(), pokedex: today })

    expect(await loadPokedex(async () => tomorrow)).toEqual(tomorrow)
  })

  it('stays in use under another data version when the server can’t be reached', async () => {
    await deviceStore('pokedex').set(POKEDEX_VERSION, {
      savedAt: Date.now(),
      dataVersion: 'an older release',
      pokedex: today,
    })

    expect(await loadPokedex(noSignal)).toEqual(today)
  })

  it('ignores a copy saved in an older shape', async () => {
    await deviceStore('pokedex').set('0', { savedAt: Date.now(), pokedex: { moves: {} } })
    await expect(loadPokedex(noSignal)).rejects.toThrow('fetch failed')
    expect(POKEDEX_VERSION).not.toBe('0')
  })

  it('is cleared with the rest of the device’s data', async () => {
    await loadPokedex(async () => today)
    await forgetDevice(new QueryClient())
    await reload()

    await expect(loadPokedex(noSignal)).rejects.toThrow('fetch failed')
  })

  it('is still fetched when storage can’t be opened', async () => {
    vi.stubGlobal('indexedDB', {
      open: () => {
        throw new Error('blocked')
      },
    })
    expect(await loadPokedex(async () => today)).toEqual(today)
  })
})
