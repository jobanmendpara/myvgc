import { useMediaQuery } from '@vueuse/core'
import { readStored, writeStored } from '@/lib/storage'

const KEY = 'myvgc-sidebar'

/**
 * The desktop layout: from Tailwind's `xl` (1280px) a sidebar replaces the header (MYVGC-967).
 * The User can collapse the sidebar to a rail of icons, a Device setting.
 */
export function useSidebarLayout() {
  const shown = useMediaQuery('(min-width: 1280px)')
  const collapsed = useState('sidebar-collapsed', () => readStored(KEY) === 'collapsed')
  function toggleCollapsed() {
    collapsed.value = !collapsed.value
    writeStored(KEY, collapsed.value ? 'collapsed' : 'open')
  }
  return { shown, collapsed: readonly(collapsed), toggleCollapsed }
}
