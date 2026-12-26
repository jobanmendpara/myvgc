// What the running app says about its server, read from `GET /api/health`: the Release version
// (ADR 43) and the Environment's name (ADR 50).

/**
 * The query key of the health answer. It is never saved on the device (`device-cache.ts`): a copy
 * from before an update would name the old release.
 */
export const HEALTH_KEY = 'health'

/**
 * The caption for a Release version: "MyVGC 0.3.8", or "Unreleased build" when the build has no
 * release tag, with the Environment's name after it when the install has one: "MyVGC 0.3.8 · UAT".
 * Null while the version is still unknown (undefined: not answered yet, or no signal), so nothing
 * is shown rather than a guess.
 */
export function releaseVersionCaption(version: string | null, environment?: string | null): string
export function releaseVersionCaption(
  version: string | null | undefined,
  environment?: string | null,
): string | null
export function releaseVersionCaption(
  version: string | null | undefined,
  environment?: string | null,
) {
  if (version === undefined) return null
  const release = version ? `MyVGC ${version}` : 'Unreleased build'
  return environment ? `${release} · ${environment}` : release
}
