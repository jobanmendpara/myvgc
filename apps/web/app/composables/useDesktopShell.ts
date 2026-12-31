// PROTOTYPE (MYVGC-966): a sidebar shell and Dashboard for wide screens, not for merging.
import { useMediaQuery } from '@vueuse/core'
import { readStored, writeStored } from '@/lib/storage'

const KEY = 'myvgc:prototype-layout'

/**
 * Whether to show the prototype desktop layout: from Tailwind's `xl` (1280px), unless switched
 * back to the current one for comparison. Narrower screens never change.
 */
export function useDesktopShell() {
  const wideEnough = useMediaQuery('(min-width: 1280px)')
  const chosen = useState<boolean>('prototype-layout', () => readStored(KEY) !== 'current')
  const desktop = computed(() => wideEnough.value && chosen.value)
  function setNewLayout(value: boolean) {
    chosen.value = value
    writeStored(KEY, value ? 'new' : 'current')
  }
  return { desktop, wideEnough, chosen, setNewLayout }
}
