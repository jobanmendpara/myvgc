import { DATA_VERSION } from '@myvgc/core/schema'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { countsAsSavedAt, DAY, isFresh, savedNow } from '../app/lib/device-copy'

// When a copy of server data kept on the device (ADR 17) can be used without fetching again.

const NOW = new Date(2026, 11, 1, 12, 0, 0).getTime()

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => vi.useRealTimers())

describe('A copy on the device', () => {
  it('saved now records the time and this build’s data version', () => {
    expect(savedNow()).toEqual({ savedAt: NOW, dataVersion: DATA_VERSION })
  })

  it('is fresh until just under a day old', () => {
    const copy = savedNow()
    vi.advanceTimersByTime(DAY - 1)
    expect(isFresh(copy)).toBe(true)
    expect(countsAsSavedAt(copy)).toBe(NOW)
  })

  it('is stale at exactly a day old', () => {
    const copy = savedNow()
    vi.advanceTimersByTime(DAY)
    expect(isFresh(copy)).toBe(false)
  })

  it.each([
    ['saved under another data version', { savedAt: NOW, dataVersion: 'another data version' }],
    ['with no data version', { savedAt: NOW }],
    ['that isn’t there', undefined],
  ])('%s is stale and counts as saved at the start of time', (_, copy) => {
    expect(isFresh(copy)).toBe(false)
    expect(countsAsSavedAt(copy)).toBe(0)
  })
})
