import { describe, expect, it } from 'vitest'
import { isTypeId } from '../src/schema'

describe('isTypeId', () => {
  it("accepts one of the 18 types' IDs", () => {
    expect(isTypeId('fire')).toBe(true)
    expect(isTypeId('fairy')).toBe(true)
  })

  it('refuses anything else, a display name and Stellar included', () => {
    for (const value of ['Fire', 'stellar', '', undefined, null, 1, ['fire']]) {
      expect(isTypeId(value)).toBe(false)
    }
  })
})
