import { describe, expect, it } from 'vitest'
import { pokedexSubPage } from '../app/lib/areas'

describe('pokedexSubPage', () => {
  it('is the open tab on the Pokédex itself', () => {
    expect(pokedexSubPage('/pokedex', 'moves')).toBe('moves')
    expect(pokedexSubPage('/pokedex/', 'items')).toBe('items')
  })

  it("is what an entry's address says, whatever the tab", () => {
    expect(pokedexSubPage('/pokedex/abilities/intimidate', 'species')).toBe('abilities')
    expect(pokedexSubPage('/pokedex/types', 'species')).toBe('types')
    expect(pokedexSubPage('/pokedex/types/fire', 'moves')).toBe('types')
  })

  it('is none outside the Pokédex', () => {
    expect(pokedexSubPage('/teams', 'species')).toBeNull()
  })
})
