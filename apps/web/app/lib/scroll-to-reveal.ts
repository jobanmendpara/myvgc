/** A scrolling box: where it's scrolled to, its visible size, and how much its sticky headers cover. */
export interface ScrollBox {
  scrollLeft: number
  scrollTop: number
  /** The visible width and height, without borders or scrollbars. */
  width: number
  height: number
  /** The width of the sticky column on the left and the height of the sticky row on top. */
  coveredLeft: number
  coveredTop: number
}

/** A target's place in the box's content, measured from its top left corner. */
export interface ContentRect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Where to scroll a box so a target is in view, clear of the sticky headers, moving each way
 * only as far as it must. Undefined when the target is already in view, so nothing moves.
 * A target too big for the box shows its start.
 */
export function scrollToReveal(
  box: ScrollBox,
  target: ContentRect,
): { left: number; top: number } | undefined {
  const left = reveal(box.scrollLeft, box.width, box.coveredLeft, target.left, target.width)
  const top = reveal(box.scrollTop, box.height, box.coveredTop, target.top, target.height)
  return left === box.scrollLeft && top === box.scrollTop ? undefined : { left, top }
}

// One axis: the scroll position that shows [start, start + size) between the sticky part and the
// far edge.
function reveal(scroll: number, visible: number, covered: number, start: number, size: number) {
  const fromStart = start - covered
  if (start < scroll + covered) return fromStart
  const fromEnd = start + size - visible
  if (fromEnd > scroll) return Math.min(fromEnd, fromStart)
  return scroll
}
