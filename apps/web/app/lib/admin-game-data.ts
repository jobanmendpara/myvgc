import {
  type GameDataCommit,
  type GameDataCorrection,
  type GameDataView,
  STAT_NAMES,
} from '@myvgc/core/schema'
import { formatDates } from './format'

// The Game data section of the Admin page: what the data behind MyVGC is, read only. The API's
// view (`GET /api/admin/game-data`) is turned into the rows the page shows.

/** The first query key of the view. It is never saved on the device (`device-cache.ts`). */
export const ADMIN_GAME_DATA_KEY = 'admin-game-data'

/** The MyVGC version to show: the release's, or "Unreleased build" when the build has no release tag. */
export const versionLabel = (myvgcVersion: string | null) => myvgcVersion ?? 'Unreleased build'

/** A Showdown commit as the page lists it. */
export interface CommitRow extends GameDataCommit {
  /** The day it was committed, such as "3 Dec 2026". */
  dateLabel: string
}

/** One row of the Data source table: a calendar Regulation and the commit its rules come from. */
export interface RegulationRow {
  regulation: string
  /** Its data is frozen at a commit other than the one the latest Regulation follows. */
  frozen: boolean
  /** Null for a Regulation MyVGC has no rules for. */
  commit: CommitRow | null
}

const commitRow = (commit: GameDataCommit): CommitRow => ({
  ...commit,
  dateLabel: formatDates(commit.date),
})

/**
 * The Data source: a row for every calendar Regulation, newest first, and the commits that serve
 * no Regulation, so every commit the data came from is on the page.
 */
export function gameDataRows(view: Pick<GameDataView, 'regulations' | 'commits'>) {
  return {
    regulations: view.regulations.map(({ regulation, frozen, commit }): RegulationRow => ({
      regulation,
      frozen,
      commit: commit ? commitRow(commit) : null,
    })),
    otherCommits: view.commits.filter((commit) => commit.regulations.length === 0).map(commitRow),
  }
}

type CorrectionField = GameDataCorrection['field']

const FIELD_LABELS: Record<CorrectionField, string> = {
  ...STAT_NAMES,
  power: 'Power',
  accuracy: 'Accuracy',
  pp: 'PP',
  priority: 'Priority',
  chance: 'Effect chance',
}

/** A correction's field in words. `secondary` says which effect a chance is for, from 0. */
export function correctionFieldLabel(field: CorrectionField, secondary: number | null) {
  const label = FIELD_LABELS[field]
  return secondary === null ? label : `${label} (effect ${secondary + 1})`
}

export interface CorrectionItem {
  key: string
  name: string
  field: string
  from: number
  to: number
}

const GROUPS = [
  { title: 'Pokémon', kind: 'species' },
  { title: 'Moves', kind: 'move' },
] as const

/** The Balance corrections grouped under Pokémon and Moves. A group with none is left out. */
export function correctionGroups(corrections: readonly GameDataCorrection[]) {
  return GROUPS.map(({ title, kind }) => ({
    title,
    kind,
    items: corrections
      .filter((correction) => correction.kind === kind)
      .map((correction): CorrectionItem => ({
        key: `${kind}:${correction.name}:${correction.field}:${correction.secondary ?? ''}`,
        name: correction.name,
        field: correctionFieldLabel(correction.field, correction.secondary),
        from: correction.from,
        to: correction.to,
      })),
  })).filter((group) => group.items.length > 0)
}
