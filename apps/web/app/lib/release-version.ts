// The Release version the running app shows in Settings (ADR 43), read from `GET /api/health`.

/**
 * The query key of the Release version. It is never saved on the device (`device-cache.ts`): a copy
 * from before an update would name the old release.
 */
export const RELEASE_VERSION_KEY = 'release-version'

/** The caption for a Release version: "MyVGC 0.3.8", or "Unreleased build" when the build has no release tag. */
export const releaseVersionCaption = (version: string | null) =>
  version ? `MyVGC ${version}` : 'Unreleased build'
