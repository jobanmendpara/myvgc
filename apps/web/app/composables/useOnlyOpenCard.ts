/**
 * Keeps one Short card or Full card open at a time (MYVGC-938): each says when it opens, and the
 * one open before closes.
 *
 * A tap on another card's trigger doesn't count as a tap outside the open one, whose listener
 * never gets it (the triggers stop the click), so the cards can't be left to close themselves.
 */
export function useOnlyOpenCard() {
  const openId = useState<string | null>('open-card', () => null)
  const id = useId()
  const open = computed({
    get: () => openId.value === id,
    set: (value) => {
      if (value) openId.value = id
      else if (openId.value === id) openId.value = null
    },
  })
  // A popover gives its trigger the focus back as it closes. Not when another card is what closed
  // it: the focus leaving that card would close it too.
  const keepFocus = (event: Event) => {
    if (openId.value !== null) event.preventDefault()
  }
  return { open, keepFocus }
}
