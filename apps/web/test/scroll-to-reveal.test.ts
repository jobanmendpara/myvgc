import { describe, expect, it } from 'vitest'
import { scrollToReveal } from '../app/lib/scroll-to-reveal'

// A 300 × 200 box scrolled to the start, whose sticky headers cover 40 px on the left and 30 on top.
const box = {
  scrollLeft: 0,
  scrollTop: 0,
  width: 300,
  height: 200,
  coveredLeft: 40,
  coveredTop: 30,
}

describe('scrolling a box to reveal a target', () => {
  it("doesn't move when the target is already in view", () => {
    expect(scrollToReveal(box, { left: 100, top: 50, width: 32, height: 32 })).toBeUndefined()
  })

  it('scrolls right just far enough to show a target past the right edge', () => {
    expect(scrollToReveal(box, { left: 500, top: 50, width: 32, height: 32 })).toEqual({
      left: 232,
      top: 0,
    })
  })

  it('scrolls left so a target sits just clear of the sticky column, not under it', () => {
    expect(
      scrollToReveal({ ...box, scrollLeft: 400 }, { left: 420, top: 50, width: 32, height: 32 }),
    ).toEqual({ left: 380, top: 0 })
  })

  it('scrolls down and up the same way, clear of the sticky header row', () => {
    expect(scrollToReveal(box, { left: 100, top: 400, width: 32, height: 32 })).toEqual({
      left: 0,
      top: 232,
    })
    expect(
      scrollToReveal({ ...box, scrollTop: 300 }, { left: 100, top: 310, width: 32, height: 32 }),
    ).toEqual({ left: 0, top: 280 })
  })

  it('scrolls both ways at once for a target off to the right and below', () => {
    expect(scrollToReveal(box, { left: 500, top: 400, width: 32, height: 32 })).toEqual({
      left: 232,
      top: 232,
    })
  })

  it('shows the start of a target too big for the box', () => {
    expect(scrollToReveal(box, { left: 500, top: 50, width: 400, height: 32 })).toEqual({
      left: 460,
      top: 0,
    })
  })
})
