import type { Pokedex } from '@myvgc/core/schema'
import { useQuery } from '@tanstack/vue-query'
import { DAY } from '@/lib/device-copy'
import { loadPokedex } from '@/lib/device-pokedex'

/**
 * The Pokédex's details: descriptions, move fields, weights, forms and learnsets, keyed by
 * Showdown ID (ADR 17). It waits for the names list, then loads in the background. The copy kept
 * on the device is used with no signal and refreshed once a day when online; like the rest of the
 * device's data, it is cleared on logout. Until it arrives on a first visit, pages show what the
 * names list has.
 */
export function useChampionsPokedex() {
  const names = useChampionsNames()
  return useQuery({
    queryKey: ['pokedex'],
    queryFn: () => loadPokedex(() => $fetch<Pokedex>('/api/pokedex')),
    enabled: computed(() => names.data.value !== undefined),
    // Run even when the browser says it is offline: the copy on the device needs no signal, and
    // a launch with no signal would otherwise leave the query paused (DEV-209).
    networkMode: 'offlineFirst',
    staleTime: DAY,
    gcTime: Infinity,
  })
}
