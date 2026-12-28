import { describe, expect, it } from 'vitest'
import { championsNames, championsPokedex, itemCategory } from '../src'

describe('itemCategory', () => {
  const pokedex = championsPokedex()

  // Fails on a Data bump that brings a new item: add its row to item-categories.ts.
  it('has a category for every item in Champions', () => {
    const missing = Object.entries(championsNames().items)
      .filter(([id]) => !itemCategory(id, pokedex.items[id]))
      .map(([id, name]) => `${name} (${id})`)
    expect(missing).toEqual([])
  })

  it('puts Mega Stones and Berries in their categories without a row', () => {
    expect(itemCategory('charizarditex', pokedex.items.charizarditex)).toBe('Mega Stone')
    expect(itemCategory('sitrusberry', pokedex.items.sitrusberry)).toBe('Berry')
  })

  it('has none for an item it doesn’t know', () => {
    expect(itemCategory('notanitem', undefined)).toBeUndefined()
    expect(itemCategory('constructor', undefined)).toBeUndefined()
  })
})
