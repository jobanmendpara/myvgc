import { describe, expect, it } from 'vitest'
import { sideCardLeft } from '../app/lib/side-card'

describe("placing a picker's Full card beside its list", () => {
  it('sits left of the list when there is room', () => {
    expect(sideCardLeft({ left: 800, right: 1100 }, 1280)).toBe(472)
  })

  it('sits right of the list when there is only room there', () => {
    expect(sideCardLeft({ left: 40, right: 400 }, 1280)).toBe(408)
  })

  it('has no place when neither side has room, so it never covers the list', () => {
    expect(sideCardLeft({ left: 25, right: 675 }, 700)).toBeUndefined()
  })

  it('takes a side that only just fits', () => {
    expect(sideCardLeft({ left: 336, right: 700 }, 800)).toBe(8)
    expect(sideCardLeft({ left: 100, right: 400 }, 736)).toBe(408)
    expect(sideCardLeft({ left: 335, right: 700 }, 800)).toBeUndefined()
    expect(sideCardLeft({ left: 100, right: 400 }, 735)).toBeUndefined()
  })
})
