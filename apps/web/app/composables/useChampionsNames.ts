import type { ChampionsNames } from '@myvgc/core/schema'
import { useQuery } from '@tanstack/vue-query'
import { namesQuery } from '@/lib/device-names'

/**
 * The names list for pickers: display names for every Champions species, move, item and
 * ability, keyed by Showdown ID, each species' abilities, base stats and types, and each move's
 * type, power and accuracy (ADR 17). The last copy is kept on the device, so pickers work with no
 * signal; when online it is refreshed once a day, or at once after a release with new Pokémon
 * data (`device-names.ts`). Store the IDs, show the names (ADR 14). Like the rest of the device's
 * data it is cleared on logout; it is the same for every User, so it needs no User in its key.
 */
export function useChampionsNames() {
  return useQuery(namesQuery(() => $fetch<ChampionsNames>('/api/names')))
}
