import {
  onTypesPage,
  parseTypesLayout,
  type TypesLayout,
  TYPES_LAYOUT_KEY,
} from '@/lib/types-layout'
import { readStored, writeStored } from '@/lib/storage'

/**
 * The Types page's Types layout, a Device setting (DEV-305), and the way to change it. Shared by
 * the page and its Display options, so a change relays the page out at once. `shown` is whether
 * the page on screen is the Types page, the only one with a Types layout.
 */
export function useTypesLayout() {
  const route = useRoute()
  const stored = useState<TypesLayout>('types-layout', () =>
    parseTypesLayout(readStored(TYPES_LAYOUT_KEY)),
  )
  const shown = computed(() => onTypesPage(route.path))

  function setLayout(value: TypesLayout) {
    stored.value = value
    writeStored(TYPES_LAYOUT_KEY, value)
  }

  return { shown, layout: readonly(stored), setLayout }
}
