/** The Pokédex list's tabs, in order, with what the empty pane says while each is open. */
export const POKEDEX_TABS = [
  { kind: 'species', label: 'Pokémon', placeholder: 'Select a Pokémon' },
  { kind: 'moves', label: 'Moves', placeholder: 'Select a move' },
  { kind: 'items', label: 'Items', placeholder: 'Select an item' },
  { kind: 'abilities', label: 'Abilities', placeholder: 'Select an ability' },
] as const

export type PokedexTabKind = (typeof POKEDEX_TABS)[number]['kind']

/**
 * The Pokédex list's open tab. It lasts for the session, like a list's search (useListSearch),
 * so it survives opening an entry and going Back on a phone.
 */
export function usePokedexTab() {
  return useState<PokedexTabKind>('pokedex-tab', () => 'species')
}
