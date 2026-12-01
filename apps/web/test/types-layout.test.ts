import { describe, expect, it } from 'vitest'
import { onTypesPage, parseTypesLayout, TYPES_LAYOUTS } from '../app/lib/types-layout'

describe('Types layout', () => {
  it('lists Chart, List and Calculator, in that order', () => {
    expect(TYPES_LAYOUTS).toEqual(['chart', 'list', 'calculator'])
  })

  it('reads back a stored Types layout', () => {
    expect(parseTypesLayout('list')).toBe('list')
    expect(parseTypesLayout('calculator')).toBe('calculator')
  })

  it('starts as Chart when nothing, or anything unknown, is stored', () => {
    expect(parseTypesLayout(null)).toBe('chart')
    expect(parseTypesLayout('grid')).toBe('chart')
    expect(parseTypesLayout('')).toBe('chart')
  })
})

describe('onTypesPage', () => {
  it('is the Types page itself, with or without a trailing slash', () => {
    expect(onTypesPage('/pokedex/types')).toBe(true)
    expect(onTypesPage('/pokedex/types/')).toBe(true)
  })

  it('is not a type entry or another Pokédex page', () => {
    expect(onTypesPage('/pokedex/types/fire')).toBe(false)
    expect(onTypesPage('/pokedex')).toBe(false)
    expect(onTypesPage('/pokedex/moves/flamethrower')).toBe(false)
  })
})
