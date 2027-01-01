import { isTypeId, type TypeId } from '@myvgc/core/schema'
import { PICKED_TYPES_KEYS, usePickedTypePlaces, usePickedTypes } from './usePickedTypes'
import { usePokedexTab } from './usePokedexTab'

/** The type `?type=` asks for, or undefined for one that isn't one of the 18. */
function typeAsked(value: unknown): TypeId | undefined {
  const id = Array.isArray(value) ? value[0] : value
  return isTypeId(id) ? id : undefined
}

/**
 * A Type icon elsewhere in the Pokédex opens the Types page as /pokedex/types?type=fire: this
 * picks that type there and for the Pokémon tab's filter, shows that tab, then drops `type` from
 * the address, so the same icon works again and a reload keeps the picks, not the address.
 */
export function usePickedTypeFromAddress() {
  const route = useRoute()
  const places = usePickedTypePlaces()
  const speciesFilter = usePickedTypes(PICKED_TYPES_KEYS.speciesFilter)
  const tab = usePokedexTab()
  watch(
    () => route.query.type,
    (asked) => {
      if (asked === undefined) return
      const type = typeAsked(asked)
      if (type) {
        places.value = [type, null]
        speciesFilter.value = [type]
        tab.value = 'species'
      }
      const query = { ...route.query }
      delete query.type
      void navigateTo({ path: route.path, query, hash: route.hash }, { replace: true })
    },
    { immediate: true },
  )
}
