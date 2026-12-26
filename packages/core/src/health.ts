import { z } from 'zod'

/**
 * What `GET /api/health` answers, with or without a session: whether the database answered, and
 * the Release version this build is and the Environment's name. The web app reads it to show both.
 */
export const healthSchema = z.object({
  /** `ok` when the database answered; `error` (with HTTP 503) when it didn't. */
  status: z.enum(['ok', 'error']),
  /**
   * The Release version without the `v`, such as `0.3.8`, or null on a build with no release tag,
   * which the web app shows as "Unreleased build".
   */
  version: z.string().nullable(),
  /**
   * The Environment's name from `MYVGC_ENVIRONMENT`, such as `UAT`, or null on an install without
   * one, where the web app shows nothing.
   */
  environment: z.string().nullable(),
})
export type Health = z.infer<typeof healthSchema>
