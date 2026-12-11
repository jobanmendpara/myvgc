import { type BalanceCorrection, BALANCE_CORRECTIONS, gameDataView } from '@myvgc/core'
import { Hono } from 'hono'
import type { AppEnv } from '../app'
import type { Config } from '../config'
import { requireAdmin } from '../roles'

/** What the Game data section reports besides the extracted data. */
export interface GameDataSettings {
  /** The release this build is, such as `0.3.1`. Null or left out on a build with no release tag. */
  version?: string | null
  /** The Balance corrections in force. Defaults to `BALANCE_CORRECTIONS`. */
  corrections?: readonly BalanceCorrection[]
}

/** The settings the server starts the section with: the release version from its config. */
export function gameDataSettings(config: Pick<Config, 'MYVGC_RELEASE_VERSION'>): GameDataSettings {
  return { version: config.MYVGC_RELEASE_VERSION ?? null }
}

/**
 * The Game data section of the Admin page (#749), mounted at /api/admin behind the session
 * middleware: the release version, the Data version, the Showdown commits the data came from and
 * the Balance corrections in force. An Admin or the Superadmin gets past `requireAdmin`. It reads
 * what is built into the app and the install's calendar, and makes no request of its own.
 */
export function gameDataRoutes({
  version = null,
  corrections = BALANCE_CORRECTIONS,
}: GameDataSettings = {}) {
  return new Hono<AppEnv>().use('/game-data', requireAdmin).get('/game-data', async (c) => {
    const { regulations } = await c.var.calendar()
    return c.json(
      gameDataView({
        myvgcVersion: version,
        corrections,
        regulations: regulations.map((period) => period.regulation),
      }),
    )
  })
}
