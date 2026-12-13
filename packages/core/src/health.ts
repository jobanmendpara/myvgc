import { z } from 'zod'

/**
 * What `GET /api/health` answers, with or without a session: whether the database answered, and
 * the Release version this build is. The web app reads it for the Release version in Settings.
 */
export const healthSchema = z.object({
  /** `ok` when the database answered; `error` (with HTTP 503) when it didn't. */
  status: z.enum(['ok', 'error']),
  /**
   * The Release version without the `v`, such as `0.3.8`, or null on a build with no release tag,
   * which the web app shows as "Unreleased build".
   */
  version: z.string().nullable(),
})
export type Health = z.infer<typeof healthSchema>
