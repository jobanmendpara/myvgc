import { type BrowserContext, test as base } from '@playwright/test'

export { expect } from '@playwright/test'

// Tests started so far in this worker process.
let started = 0

/**
 * Whether every test reaches the app as one client, as on UAT, where the reverse proxy in front of
 * the app replaces a forwarded address with the runner's own (MYVGC-899). The Deploy UAT workflow
 * sets SMOKE_SHARED_CLIENT_ADDRESS=true there.
 */
export const sharedClientAddress = process.env.SMOKE_SHARED_CLIENT_ADDRESS === 'true'

// Sign-ups and log-ins, which the app limits to 3 per client in 10 seconds.
const LIMITED_AUTH_PATHS = /\/api\/auth\/sign-(up|in)\//
// How often a limited request is sent before its 429 is passed on to the page.
const LIMITED_TRIES = 12

/**
 * Sends sign-ups and log-ins again after the app's rate limit refuses them (429), waiting as long as
 * its `X-Retry-After` header says, so tests sharing one client address queue up instead of failing.
 * The page sees only the final answer.
 */
async function waitOutAuthRateLimit(context: BrowserContext) {
  await context.route(LIMITED_AUTH_PATHS, async (route) => {
    for (let tries = 1; ; tries++) {
      const response = await route.fetch()
      if (response.status() !== 429 || tries >= LIMITED_TRIES) {
        await route.fulfill({ response })
        return
      }
      const seconds = Number(response.headers()['x-retry-after'])
      const wait = (Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 15) : 10) * 1000
      // A little past the window, so the retry isn't refused again by a rounding of the second.
      await new Promise((resolve) => setTimeout(resolve, wait + 250))
    }
  })
}

/**
 * Each test as a client of its own. Every test runs from this one machine, and the app limits
 * sign-ups and log-ins per client (DEV-72), so together they would trip the limit. A forwarded
 * address, as a reverse proxy sends, from 198.18.0.0/15 (set aside for testing), tells them apart.
 * Where the address can't be told apart (`sharedClientAddress`), limited requests wait their turn.
 */
export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, use, testInfo) => {
    started++
    await use({
      ...extraHTTPHeaders,
      'x-forwarded-for': `198.18.${testInfo.workerIndex % 256}.${started % 256}`,
    })
  },
  context: async ({ context }, use) => {
    if (sharedClientAddress) await waitOutAuthRateLimit(context)
    await use(context)
  },
})
