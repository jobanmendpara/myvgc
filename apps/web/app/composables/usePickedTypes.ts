import { readPickedTypes, type TypeId } from '@myvgc/core/schema'
import { readSessionStored, writeSessionStored } from '@/lib/storage'

/**
 * Up to two picked types that last for the browser tab's session (DEV-352): shared while the app
 * stays open, kept in sessionStorage so a reload keeps them, and empty in a new tab.
 */
export function usePickedTypes(key: string) {
  const picked = useState<TypeId[]>(key, () => readPickedTypes(readSessionStored(key)))
  watch(picked, (types) => writeSessionStored(key, JSON.stringify(types)))
  return picked
}
