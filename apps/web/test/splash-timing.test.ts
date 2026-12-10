import { describe, expect, it } from 'vitest'
import {
  FADE_MS,
  FULL_WAVE_MS,
  SPLASH_MAX_HOLD_MS,
  planSplashDismissal,
  splashMaxHoldLeftMs,
} from '../app/lib/splash-timing'

describe('the Splash screen minimum hold', () => {
  it('is one full wave: the last of five letters has landed', () => {
    // 4 staggers of 55 ms, then a hop of 0.4 of the 0.80 s period.
    expect(FULL_WAVE_MS).toBe(540)
  })

  it('waits out what is left of the wave when the first page is ready early', () => {
    expect(planSplashDismissal(100, false).waitMs).toBe(440)
  })

  it('does not wait once a full wave has been shown', () => {
    expect(planSplashDismissal(540, false).waitMs).toBe(0)
    expect(planSplashDismissal(5_000, false).waitMs).toBe(0)
  })

  it('fades out when motion is allowed', () => {
    expect(planSplashDismissal(0, false).fadeMs).toBe(FADE_MS)
    expect(FADE_MS).toBe(180)
  })

  it('still holds for a full wave under reduced motion, to avoid a flicker, but goes without a fade', () => {
    expect(planSplashDismissal(100, true)).toEqual({ waitMs: 440, fadeMs: 0 })
    expect(planSplashDismissal(900, true)).toEqual({ waitMs: 0, fadeMs: 0 })
  })
})

describe('the Splash screen maximum hold', () => {
  it('is ten seconds', () => {
    expect(SPLASH_MAX_HOLD_MS).toBe(10_000)
  })

  it('makes it leave ten seconds after it was shown, if the first page is never ready', () => {
    expect(splashMaxHoldLeftMs(0)).toBe(10_000)
    expect(splashMaxHoldLeftMs(1_500)).toBe(8_500)
  })

  it('makes it leave at once when it has already been shown that long', () => {
    expect(splashMaxHoldLeftMs(10_000)).toBe(0)
    expect(splashMaxHoldLeftMs(12_000)).toBe(0)
  })

  it('comes after one full wave, so the minimum hold still applies', () => {
    expect(SPLASH_MAX_HOLD_MS).toBeGreaterThan(FULL_WAVE_MS)
  })
})
