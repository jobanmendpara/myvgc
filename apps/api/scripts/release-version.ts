// The Release version `pnpm preview` reports (#875), shared by scripts/preview.ts, which prints and
// stores it, and preview-server.ts, which gives it to the app. Read as config.ts reads it, but
// without loadConfig, which needs DATABASE_URL. Imports nothing, so plain `node` can load it.

/**
 * MYVGC_RELEASE_VERSION trimmed, such as 0.3.8, or null (an unreleased build) when it is unset or
 * blank. A leading `v` is kept as given: the variable takes the bare number, as in config.ts.
 */
export function releaseVersionFromEnv(env: NodeJS.ProcessEnv = process.env): string | null {
  return env.MYVGC_RELEASE_VERSION?.trim() || null
}
