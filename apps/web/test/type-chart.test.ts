import { describe, expect, it } from 'vitest'
import {
  typeChartHighlights as fullHighlights,
  typeChartCellLit,
  typeChartColumnLit,
  typeChartRowLit,
} from '../app/lib/type-chart'

// The lit columns and rows, for the tests that don't look at which picks they came from.
const typeChartHighlights = (...args: Parameters<typeof fullHighlights>) => {
  const { columns, rows } = fullHighlights(...args)
  return { columns, rows }
}

describe("the type chart's highlights", () => {
  it('highlights nothing with no type picked and nothing hovered', () => {
    expect(typeChartHighlights([null, null])).toEqual({ columns: [], rows: [] })
  })

  it("highlights one picked type's column", () => {
    expect(typeChartHighlights(['water', null])).toEqual({ columns: ['water'], rows: [] })
  })

  it('keeps a lone row picked as a row, once the column is unpicked', () => {
    expect(typeChartHighlights([null, 'ground'])).toEqual({ columns: [], rows: ['ground'] })
    expect(fullHighlights([null, 'ground']).crossing).toBeUndefined()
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
    expect(fullHighlights(['water', null])).toMatchObject({
      pickedColumn: 'water',
      pickedRow: undefined,
    })
  })

  it('names the cell where the picked column and row cross: the second attacking the first', () => {
    expect(fullHighlights(['water', 'ground']).crossing).toEqual({
      attacker: 'ground',
      defender: 'water',
    })
  })

  it('names no crossing cell with fewer than two types picked, whatever is hovered', () => {
    expect(fullHighlights([null, null]).crossing).toBeUndefined()
    expect(fullHighlights(['water', null]).crossing).toBeUndefined()
    expect(
      fullHighlights(['water', null], { attacker: 'fire', defender: 'grass' }).crossing,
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
    expect(typeChartHighlights([null, null], { attacker: 'fire', defender: 'grass' })).toEqual({
      columns: ['grass'],
      rows: ['fire'],
    })
  })
})

describe("the type chart's lit cells", () => {
  // Fire hovered on Grass: Fire's row has 2s and ½s, Grass's column has ½s and 2s.
  const highlights = fullHighlights([null, null], { attacker: 'fire', defender: 'grass' })

  it('lights every cell in a lit row or column, the coloured 2, ½ and 0 cells too', () => {
    expect(typeChartCellLit(highlights, { attacker: 'fire', defender: 'normal' })).toBe(true) // 1×
    expect(typeChartCellLit(highlights, { attacker: 'fire', defender: 'bug' })).toBe(true) // 2×
    expect(typeChartCellLit(highlights, { attacker: 'fire', defender: 'water' })).toBe(true) // ½×
    expect(typeChartCellLit(highlights, { attacker: 'normal', defender: 'grass' })).toBe(true)
    expect(typeChartCellLit(highlights, { attacker: 'ground', defender: 'grass' })).toBe(true) // ½×
  })

  it('leaves the cells outside the lit rows and columns unlit', () => {
    expect(typeChartCellLit(highlights, { attacker: 'water', defender: 'fire' })).toBe(false)
  })
})

describe("the type chart's lit headers", () => {
  // Water then Ground picked, Fire hovered on Grass.
  const highlights = fullHighlights(['water', 'ground'], { attacker: 'fire', defender: 'grass' })

  it("lights the picked and hovered columns' headers, and no others", () => {
    expect(typeChartColumnLit(highlights, 'water')).toBe(true)
    expect(typeChartColumnLit(highlights, 'grass')).toBe(true)
    expect(typeChartColumnLit(highlights, 'ground')).toBe(false)
    expect(typeChartColumnLit(highlights, 'fire')).toBe(false)
  })

  it("lights the picked and hovered rows' headers, and no others", () => {
    expect(typeChartRowLit(highlights, 'ground')).toBe(true)
    expect(typeChartRowLit(highlights, 'fire')).toBe(true)
    expect(typeChartRowLit(highlights, 'water')).toBe(false)
    expect(typeChartRowLit(highlights, 'grass')).toBe(false)
  })

  it('lights a cell exactly when its column header or row header is lit', () => {
    for (const attacker of ['water', 'ground', 'fire', 'grass', 'normal'] as const) {
      for (const defender of ['water', 'ground', 'fire', 'grass', 'normal'] as const) {
        expect(typeChartCellLit(highlights, { attacker, defender })).toBe(
          typeChartColumnLit(highlights, defender) || typeChartRowLit(highlights, attacker),
        )
      }
    }
  })
})
