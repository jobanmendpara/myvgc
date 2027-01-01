import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive, type Ref, ref, watch } from 'vue'
import {
  PICKED_TYPES_KEYS,
  usePickedTypePlaces,
  usePickedTypes,
} from '../app/composables/usePickedTypes'
import { usePickedTypeFromAddress } from '../app/composables/usePickedTypeFromAddress'
import { usePokedexTab } from '../app/composables/usePokedexTab'

/**
 * Opens the Types page at an address with these query params, standing in for the Nuxt globals
 * the composable runs on. `route.query` is what the address holds, and changing it is following
 * a link to it.
 */
function openTypesPage(query: Record<string, unknown>, hash = '') {
  const states = new Map<string, Ref>()
  const route = reactive({ path: '/pokedex/types', query, hash })
  const visited: unknown[] = []
  vi.stubGlobal('useState', (key: string, init: () => unknown) => {
    if (!states.has(key)) states.set(key, ref(init()))
    return states.get(key)
  })
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('useRoute', () => route)
  vi.stubGlobal('navigateTo', async (to: { query: Record<string, unknown> }, options: unknown) => {
    visited.push([to, options])
    route.query = to.query
  })

  const places = usePickedTypePlaces()
  const speciesFilter = usePickedTypes(PICKED_TYPES_KEYS.speciesFilter)
  const tab = usePokedexTab()
  tab.value = 'moves'
  usePickedTypeFromAddress()
  return { route, visited, places, speciesFilter, tab }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("the Types page's ?type= in the address", () => {
  it('picks the type, filters the Pokémon tab by it, shows that tab and drops the query', () => {
    const page = openTypesPage({ type: 'fire' })

    expect(page.places.value).toEqual(['fire', null])
    expect(page.speciesFilter.value).toEqual(['fire'])
    expect(page.tab.value).toBe('species')
    expect(page.visited).toEqual([
      [{ path: '/pokedex/types', query: {}, hash: '' }, { replace: true }],
    ])
  })

  it('takes the first of a repeated ?type=', () => {
    const page = openTypesPage({ type: ['water', 'fire'] })

    expect(page.places.value).toEqual(['water', null])
  })

  it('keeps the other query params and the hash when it drops the type', () => {
    const page = openTypesPage({ type: 'fire', pokemon: 'incineroar' }, '#types-picked-heading')

    expect(page.visited).toEqual([
      [
        { path: '/pokedex/types', query: { pokemon: 'incineroar' }, hash: '#types-picked-heading' },
        { replace: true },
      ],
    ])
  })

  it('drops a type that is not one of the 18 and picks nothing', () => {
    const page = openTypesPage({ type: 'shadow' })

    expect(page.places.value).toEqual([null, null])
    expect(page.speciesFilter.value).toEqual([])
    expect(page.tab.value).toBe('moves')
    expect(page.route.query).toEqual({})
  })

  it('leaves the picks and the address alone with no type in it', () => {
    const page = openTypesPage({ pokemon: 'incineroar' })

    expect(page.places.value).toEqual([null, null])
    expect(page.tab.value).toBe('moves')
    expect(page.visited).toEqual([])
  })

  it('picks again when the same type is asked for while the page is open', async () => {
    const page = openTypesPage({ type: 'fire' })
    await nextTick()
    page.places.value = ['water', 'grass']

    page.route.query = { type: 'fire' }
    await nextTick()

    expect(page.places.value).toEqual(['fire', null])
  })
})
