/** How wide a picker's Full card is beside its list, in px. */
export const SIDE_CARD_WIDTH = 320
const SIDE_CARD_GAP = 8

/**
 * Where a picker's Full card goes beside its list: its left edge, left of the list or else right
 * of it. `undefined` when neither side has room, where it would cover the list (MYVGC-671).
 */
export function sideCardLeft(
  list: { left: number; right: number },
  windowWidth: number,
): number | undefined {
  const leftOfList = list.left - SIDE_CARD_GAP - SIDE_CARD_WIDTH
  if (leftOfList >= SIDE_CARD_GAP) return leftOfList
  const rightOfList = list.right + SIDE_CARD_GAP
  if (rightOfList + SIDE_CARD_WIDTH + SIDE_CARD_GAP <= windowWidth) return rightOfList
  return undefined
}
