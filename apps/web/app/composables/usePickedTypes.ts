import { pickedTypesFrom, type TypeId, type TypePlaces, typePlacesFrom } from '@myvgc/core/schema'
import { readSessionStored, writeSessionStored } from '../lib/storage'

/**
 * The keys each set of picked types is kept under, named `pokedex-<where>-picked`: the Types
 * page's picks and the Pokémon tab's type filter.
 */
export const PICKED_TYPES_KEYS = {
  typesPage: 'pokedex-types-picked',
  speciesFilter: 'pokedex-species-types-picked',
} as const

export type PickedTypesKey = (typeof PICKED_TYPES_KEYS)[keyof typeof PICKED_TYPES_KEYS]

/**
 * The Pokémon tab's up to two picked types, which last for the browser tab's session (DEV-352):
 * shared while the app stays open, kept in sessionStorage so a reload keeps them, and empty in a
 * new tab.
 */
export function usePickedTypes(key: typeof PICKED_TYPES_KEYS.speciesFilter) {
  return useSessionTypes<TypeId[]>(key, pickedTypesFrom)
}

/** The Types page's picks by place, kept for the browser tab's session in the same way. */
export function usePickedTypePlaces() {
  return useSessionTypes<TypePlaces>(PICKED_TYPES_KEYS.typesPage, typePlacesFrom)
}

function useSessionTypes<T>(key: PickedTypesKey, read: (saved: unknown) => T) {
  const picked = useState<T>(key, () => read(readJson(readSessionStored(key))))
  watch(picked, (types) => writeSessionStored(key, JSON.stringify(types)))
  return picked
}

function readJson(saved: string | null): unknown {
  try {
    return saved === null ? undefined : JSON.parse(saved)
  } catch {
    return undefined
  }
}
