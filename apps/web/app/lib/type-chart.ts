import type { TypeId } from '@myvgc/core/schema'

/** A cell of the type chart: the attacking type's row and the defending type's column. */
export interface TypeChartCell {
  attacker: TypeId
  defender: TypeId
}

/**
 * The type chart's highlighted columns (defending types) and rows (attacking types). The first
 * picked type takes its column and the second its row, so the two cross at the second attacking
 * the first: that crossing cell is the pair's matchup. Hovering a cell adds its row and column.
 */
export function typeChartHighlights(
  picked: readonly TypeId[],
  hovered?: TypeChartCell,
): {
  pickedColumn?: TypeId
  pickedRow?: TypeId
  crossing?: TypeChartCell
  columns: TypeId[]
  rows: TypeId[]
} {
  const [pickedColumn, pickedRow] = picked
  return {
    pickedColumn,
    pickedRow,
    crossing:
      pickedColumn !== undefined && pickedRow !== undefined
        ? { attacker: pickedRow, defender: pickedColumn }
        : undefined,
    columns: [pickedColumn, hovered?.defender].filter((type) => type !== undefined),
    rows: [pickedRow, hovered?.attacker].filter((type) => type !== undefined),
  }
}
