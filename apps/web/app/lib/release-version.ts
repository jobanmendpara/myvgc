// The Release version the running app shows in Settings (ADR 43), read from `GET /api/health`.

/**
 * The query key of the Release version. It is never saved on the device (`device-cache.ts`): a copy
 * from before an update would name the old release.
 */
export const RELEASE_VERSION_KEY = 'release-version'

/**
 * The caption for a Release version: "MyVGC 0.3.8", or "Unreleased build" when the build has no
 * release tag. Null while the version is still unknown (undefined: not answered yet, or no signal),
 * so nothing is shown rather than a guess.
 */
export function releaseVersionCaption(version: string | null): string
export function releaseVersionCaption(version: string | null | undefined): string | null
export function releaseVersionCaption(version: string | null | undefined) {
  if (version === undefined) return null
  return version ? `MyVGC ${version}` : 'Unreleased build'
}
