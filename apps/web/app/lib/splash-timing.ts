// The Splash screen's timing (DEV-495). Its markup and CSS are written into the generated HTML by
// modules/splash, which reads the wave constants from here, so the animation and the minimum hold
// cannot drift apart. The plugin app/plugins/splash.client.ts applies planSplashDismissal.

/** Letters in the name "MyVGC". */
export const SPLASH_LETTER_COUNT = 5
/** Gap between one letter's hop and the next, in ms. */
export const SPLASH_STAGGER_MS = 55
/** Length of one wave cycle, in ms. */
export const SPLASH_PERIOD_MS = 800
/** The hop takes this fraction of the period, from its start; the rest of the period is rest. */
export const SPLASH_HOP_FRACTION = 0.4
/** The hop's highest point, as a fraction of the period. */
export const SPLASH_PEAK_FRACTION = 0.2

/** One full wave: the last letter has landed (4 * 55 + 0.4 * 800 = 540 ms). */
export const FULL_WAVE_MS = Math.round(
  (SPLASH_LETTER_COUNT - 1) * SPLASH_STAGGER_MS + SPLASH_HOP_FRACTION * SPLASH_PERIOD_MS,
)

/** How long the Splash screen fades out when motion is allowed, in ms. */
export const FADE_MS = 180

export interface SplashDismissal {
  /** How long to keep showing the Splash screen before it starts to leave, in ms. */
  readonly waitMs: number
  /** How long it fades out, in ms; 0 removes it at once. */
  readonly fadeMs: number
}

/**
 * When the first page is ready, how the Splash screen leaves. It always stays for one full wave,
 * even under reduced motion where nothing moves, so a quick start does not flicker it on and off.
 * With reduced motion it is removed without a fade.
 */
export function planSplashDismissal(shownForMs: number, reducedMotion: boolean): SplashDismissal {
  return {
    waitMs: Math.max(0, FULL_WAVE_MS - shownForMs),
    fadeMs: reducedMotion ? 0 : FADE_MS,
  }
}

/**
 * The longest the Splash screen stays, in ms, when the first page never becomes ready (a stuck
 * start). Without it the full-screen Splash screen would hide the page for good.
 */
export const SPLASH_MAX_HOLD_MS = 10_000

/** How long from now until the Splash screen leaves anyway, given how long it has been shown. */
export function splashMaxHoldLeftMs(shownForMs: number): number {
  return Math.max(0, SPLASH_MAX_HOLD_MS - shownForMs)
}
