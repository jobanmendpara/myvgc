import type { ListStyles } from '@myvgc/core/schema'
import { speciesFound } from '@myvgc/core/search'

/** The picks an address holds, as `?pokemon=incineroar,amoonguss`: Showdown IDs, each once. */
function picksIn(value: unknown): string[] {
  const text = typeof value === 'string' ? value : ''
  return [...new Set(text.split(',').filter((id) => /^[a-z0-9]+$/.test(id)))]
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i])

/**
 * The search over one loaded list (DEV-82), and its Search by Pokémon (DEV-300). Matching runs in
 * the browser, so it works offline. The typed query lasts for the session: it survives opening
 * an item, going Back and switching tabs, but not a reload, and it stays out of the address. The
 * picked species last for the session too, and go in the address while the list's own page is
 * open, as `?pokemon=incineroar,amoonguss`, so they survive a reload. A base species' forms come
 * from the Pokédex on the device; until it is there, each pick finds only itself.
 */
export function useListSearch<T>(
  list: keyof ListStyles,
  items: () => T[] | undefined,
  search: (items: T[], query: string, found: ReadonlySet<string>) => T[],
) {
  const route = useRoute()
  const router = useRouter()
  const base = `/${list}`
  const atBase = () => route.path.replace(/\/$/, '') === base

  const query = useState(`list-search-${list}`, () => '')
  const pokemon = useState<string[]>(`list-pokemon-${list}`, () => [])

  // Opening the list's page: picks in the address win, as from a reload or a bookmark; with
  // none there, the session's picks are put back in it.
  watch(
    () => [route.path, route.query.pokemon] as const,
    () => {
      if (!atBase()) return
      const inAddress = picksIn(route.query.pokemon)
      if (inAddress.length) {
        if (!same(inAddress, pokemon.value)) pokemon.value = inAddress
      } else if (pokemon.value.length) writeAddress(pokemon.value)
    },
    { immediate: true },
  )
  watch(pokemon, (picks) => {
    if (atBase() && !same(picks, picksIn(route.query.pokemon))) writeAddress(picks)
  })
  function writeAddress(picks: readonly string[]) {
    const rest = { ...route.query }
    delete rest.pokemon
    void router.replace({ query: picks.length ? { ...rest, pokemon: picks.join(',') } : rest })
  }

  const pokedex = useChampionsPokedex()
  const found = computed(() => speciesFound(pokemon.value, pokedex.data.value?.species))
  const searching = computed(() => query.value.trim() !== '' || pokemon.value.length > 0)
  const results = computed(() => search(items() ?? [], query.value, found.value))
  /** A search found nothing, in a list that has something in it. */
  const noMatches = computed(
    () => searching.value && results.value.length === 0 && Boolean(items()?.length),
  )
  return { query, pokemon, searching, results, noMatches }
}
