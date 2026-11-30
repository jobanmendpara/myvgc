import { describe, expect, it } from 'vitest'
import { typeChartHighlights } from '../app/lib/type-chart'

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
