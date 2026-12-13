import { type BalanceCorrection, BALANCE_CORRECTIONS, gameDataView } from '@myvgc/core'
import { Hono } from 'hono'
import type { AppEnv } from '../app'
import { requireAdmin } from '../roles'

/** What the Game data section reports besides the extracted data and the Release version. */
export interface GameDataSettings {
  /** The Balance corrections in force. Defaults to `BALANCE_CORRECTIONS`. */
  corrections?: readonly BalanceCorrection[]
}

/**
 * The Game data section of the Admin page (#749), mounted at /api/admin behind the session
 * middleware: the Release version (the app's `releaseVersion`, the one `GET /api/health` serves
 * too), the Data version, the Showdown commits the data came from and
 * the Balance corrections in force. An Admin or the Superadmin gets past `requireAdmin`. It reads
 * what is built into the app and the install's calendar, and makes no request of its own.
 */
export function gameDataRoutes(
  releaseVersion: string | null,
  { corrections = BALANCE_CORRECTIONS }: GameDataSettings = {},
) {
  return new Hono<AppEnv>().use('/game-data', requireAdmin).get('/game-data', async (c) => {
    const { regulations } = await c.var.calendar()
    return c.json(
      gameDataView({
        myvgcVersion: releaseVersion,
        corrections,
        regulations: regulations.map((period) => period.regulation),
      }),
    )
  })
}
