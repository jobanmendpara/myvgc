import { describe, expect, it } from 'vitest'
import { releaseVersionCaption } from '../app/lib/release-version'

describe('releaseVersionCaption', () => {
  it('names the Release version, or an unreleased build when the build has no release tag', () => {
    expect(releaseVersionCaption('0.3.8')).toBe('MyVGC 0.3.8')
    expect(releaseVersionCaption(null)).toBe('Unreleased build')
  })

  it('has no caption until the version is known, as when the device has no signal', () => {
    expect(releaseVersionCaption(undefined)).toBeNull()
  })

  it('names the Environment after the version, when the install has one', () => {
    expect(releaseVersionCaption('0.3.8', 'UAT')).toBe('MyVGC 0.3.8 · UAT')
    expect(releaseVersionCaption(null, 'UAT')).toBe('Unreleased build · UAT')
    expect(releaseVersionCaption('0.3.8', null)).toBe('MyVGC 0.3.8')
  })
})
