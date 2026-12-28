import type { TypeId, TypePlaces } from '@myvgc/core/schema'

/** A cell of the type chart: the attacking type's row and the defending type's column. */
export interface TypeChartCell {
  attacker: TypeId
  defender: TypeId
}

/** The type chart's lit columns (defending types) and rows (attacking types). */
export interface TypeChartHighlights {
  /** The first picked type, whose column is lit. */
  pickedColumn?: TypeId
  /** The second picked type, whose row is lit. */
  pickedRow?: TypeId
  /** The cell where the picked column and row cross, once two types are picked. */
  crossing?: TypeChartCell
  columns: TypeId[]
  rows: TypeId[]
}

/**
 * The type chart's highlighted columns (defending types) and rows (attacking types). The first
 * picked type takes its column and the second its row, so the two cross at the second attacking
 * the first, and that crossing cell is named. Hovering a cell adds its row and column.
 */
export function typeChartHighlights(
  [column, row]: TypePlaces,
  hovered?: TypeChartCell,
): TypeChartHighlights {
  const pickedColumn = column ?? undefined
  const pickedRow = row ?? undefined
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

/** Whether a defending type's column is lit, which lights its header and every cell in it. */
export function typeChartColumnLit(
  highlights: Pick<TypeChartHighlights, 'columns'>,
  defender: TypeId,
): boolean {
  return highlights.columns.includes(defender)
}

/** Whether an attacking type's row is lit, which lights its header and every cell in it. */
export function typeChartRowLit(
  highlights: Pick<TypeChartHighlights, 'rows'>,
  attacker: TypeId,
): boolean {
  return highlights.rows.includes(attacker)
}

/**
 * Whether a cell is lit: its column or its row is lit, whatever its multiplier, so the coloured
 * 2, ½ and 0 cells light up with the blank ones and agree with their headers.
 */
export function typeChartCellLit(
  highlights: Pick<TypeChartHighlights, 'columns' | 'rows'>,
  cell: TypeChartCell,
): boolean {
  return typeChartColumnLit(highlights, cell.defender) || typeChartRowLit(highlights, cell.attacker)
}
