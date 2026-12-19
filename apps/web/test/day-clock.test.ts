import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { untilNextDay, watchDayChange } from '../app/lib/day-clock'

// The device's day, kept current while a page stays open, so a form left open across a
// Regulation's start day moves to the new one (MYVGC-717).

/** A page whose visibility the test sets. */
function fakePage() {
  const doc = Object.assign(new EventTarget(), {
    visibilityState: 'visible' as DocumentVisibilityState,
  })
  return { win: new EventTarget(), doc }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('The time to the next day', () => {
  it('runs to the device’s next midnight', () => {
    expect(untilNextDay(new Date(2026, 11, 1, 23, 59, 0))).toBe(60_000)
    expect(untilNextDay(new Date(2026, 11, 1, 0, 0, 0))).toBe(24 * 60 * 60_000)
  })

  it('crosses a month and a year', () => {
    expect(untilNextDay(new Date(2026, 11, 31, 23, 0, 0))).toBe(60 * 60_000)
  })
})

describe('Watching for the day to change', () => {
  it('says the new day just after midnight while the page stays open', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 23, 58, 0))
    const { win, doc } = fakePage()
    const onDay = vi.fn()
    const stop = watchDayChange({ onDay, win, doc })

    vi.advanceTimersByTime(60_000)
    expect(onDay).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(onDay).toHaveBeenCalledExactlyOnceWith('2026-12-02')

    // And again the next night.
    vi.advanceTimersByTime(24 * 60 * 60_000)
    expect(onDay).toHaveBeenLastCalledWith('2026-12-03')
    expect(onDay).toHaveBeenCalledTimes(2)
    stop()
  })

  it('catches up when the page comes back after a phone slept through midnight', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 22, 0, 0))
    const { win, doc } = fakePage()
    const onDay = vi.fn()
    const stop = watchDayChange({ onDay, win, doc })

    // The clock moves on without the timer firing, as on a phone asleep in a pocket.
    vi.setSystemTime(new Date(2026, 11, 2, 7, 30, 0))
    doc.visibilityState = 'hidden'
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(onDay).not.toHaveBeenCalled()
    doc.visibilityState = 'visible'
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(onDay).toHaveBeenCalledExactlyOnceWith('2026-12-02')

    // Coming back again the same day changes nothing.
    win.dispatchEvent(new Event('focus'))
    expect(onDay).toHaveBeenCalledTimes(1)
    stop()
  })

  it('says nothing once stopped', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 23, 59, 0))
    const { win, doc } = fakePage()
    const onDay = vi.fn()
    watchDayChange({ onDay, win, doc })()
    vi.advanceTimersByTime(2 * 60_000)
    win.dispatchEvent(new Event('focus'))
    expect(onDay).not.toHaveBeenCalled()
  })
})
