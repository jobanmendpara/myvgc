import { describe, expect, it } from 'vitest'
import { releaseVersionFromEnv } from '../scripts/release-version'

// The rule `pnpm preview` and its API share for MYVGC_RELEASE_VERSION (#875).
describe('releaseVersionFromEnv', () => {
  it('is the Release version when MYVGC_RELEASE_VERSION is set', () => {
    expect(releaseVersionFromEnv({ MYVGC_RELEASE_VERSION: '0.3.8' })).toBe('0.3.8')
  })

  it('trims the space around it', () => {
    expect(releaseVersionFromEnv({ MYVGC_RELEASE_VERSION: '  0.3.8\n' })).toBe('0.3.8')
  })

  it.each([
    ['unset', {}],
    ['empty', { MYVGC_RELEASE_VERSION: '' }],
    ['blank', { MYVGC_RELEASE_VERSION: '   ' }],
  ])('is null, an unreleased build, when MYVGC_RELEASE_VERSION is %s', (_how, env) => {
    expect(releaseVersionFromEnv(env)).toBeNull()
  })

  it('keeps a leading v as given, since the bare number is expected', () => {
    expect(releaseVersionFromEnv({ MYVGC_RELEASE_VERSION: 'v0.3.8' })).toBe('v0.3.8')
  })
})
