import { describe, expect, it } from 'vitest'
import { typeChartHighlights as fullHighlights } from '../app/lib/type-chart'

// The lit columns and rows, for the tests that don't look at which picks they came from.
const typeChartHighlights = (...args: Parameters<typeof fullHighlights>) => {
  const { columns, rows } = fullHighlights(...args)
  return { columns, rows }
}

describe("the type chart's highlights", () => {
  it('highlights nothing with no type picked and nothing hovered', () => {
    expect(typeChartHighlights([])).toEqual({ columns: [], rows: [] })
  })

  it("highlights one picked type's column", () => {
    expect(typeChartHighlights(['water'])).toEqual({ columns: ['water'], rows: [] })
  })

  it("highlights the first picked type's column and the second's row, so they cross", () => {
    expect(typeChartHighlights(['water', 'ground'])).toEqual({
      columns: ['water'],
      rows: ['ground'],
    })
  })

  it('names which picked type takes the column and which the row', () => {
    expect(fullHighlights(['water', 'ground'])).toMatchObject({
      pickedColumn: 'water',
      pickedRow: 'ground',
    })
    expect(fullHighlights(['water'])).toMatchObject({ pickedColumn: 'water', pickedRow: undefined })
  })

  it('names the cell where the picked column and row cross: the second attacking the first', () => {
    expect(fullHighlights(['water', 'ground']).crossing).toEqual({
      attacker: 'ground',
      defender: 'water',
    })
  })

  it('names no crossing cell with fewer than two types picked, whatever is hovered', () => {
    expect(fullHighlights([]).crossing).toBeUndefined()
    expect(fullHighlights(['water']).crossing).toBeUndefined()
    expect(
      fullHighlights(['water'], { attacker: 'fire', defender: 'grass' }).crossing,
    ).toBeUndefined()
  })

  it("keeps the picked types' crossing while another cell is hovered", () => {
    expect(
      fullHighlights(['water', 'ground'], { attacker: 'fire', defender: 'grass' }).crossing,
    ).toEqual({ attacker: 'ground', defender: 'water' })
  })

  it("adds the hovered cell's row and column to the picked types'", () => {
    expect(
      typeChartHighlights(['water', 'ground'], { attacker: 'fire', defender: 'grass' }),
    ).toEqual({ columns: ['water', 'grass'], rows: ['ground', 'fire'] })
    expect(typeChartHighlights([], { attacker: 'fire', defender: 'grass' })).toEqual({
      columns: ['grass'],
      rows: ['fire'],
    })
  })
})
