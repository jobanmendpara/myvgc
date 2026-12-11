import commitDates from '../data/showdown/commit-dates.json' with { type: 'json' }
import commitsByMod from '../data/showdown/commits.json' with { type: 'json' }
import { type BalanceCorrection } from './balance-corrections'
import { modOf } from './calendar'
import { displayName } from './champions'
import { correctionsHash, makeDataVersion, showdownCommits } from './data-version'
import type {
  GameDataCommit,
  GameDataCorrection,
  GameDataRegulation,
  GameDataSource,
  GameDataView,
} from './game-data-view'

// The Game data section of the Admin page (DEV-749): which Pokémon data this install serves and
// where it came from. A pure view-builder, so it is tested with no HTTP; the API route only feeds
// it the release version, the calendar and the Balance corrections.

const SHOWDOWN_COMMITS_URL = 'https://github.com/smogon/pokemon-showdown/commit'

export interface GameDataInput {
  /** The release version of this build, or null when it has no release tag. */
  myvgcVersion: string | null
  /** The Balance corrections in force. */
  corrections: readonly BalanceCorrection[]
  /** The names of the install's calendar Regulations, oldest first. */
  regulations: readonly string[]
  /** The Showdown commit each mod came from. Defaults to `data/showdown/commits.json`. */
  commits?: Readonly<Record<string, string>>
  /** When each commit was made, by full hash, as an ISO timestamp. Defaults to `commit-dates.json`. */
  commitDates?: Readonly<Record<string, string>>
}

/** The Game data view for a build. Throws when a commit in `commits` has no date. */
export function gameDataView({
  myvgcVersion,
  corrections,
  regulations,
  commits = commitsByMod,
  commitDates: dates = commitDates,
}: GameDataInput): GameDataView {
  const commitOf = (sha: string): GameDataCommit => {
    const committed = dates[sha]
    if (!committed) throw new Error(`No date is recorded for Showdown commit ${sha}.`)
    return {
      sha,
      shortSha: sha.slice(0, 8),
      date: committed.slice(0, 10),
      url: `${SHOWDOWN_COMMITS_URL}/${sha}`,
    }
  }

  // `champions` holds the latest Regulation, which follows the pinned commit. A Regulation whose
  // mod is at any other commit has its data frozen there (ADR 41).
  const pinned = commits['champions']
  const isFrozen = (sha: string) => sha !== pinned

  const newestFirst = [...regulations].reverse()
  const regulationViews: GameDataRegulation[] = newestFirst.map((regulation) => {
    const mod = modOf(regulation)
    const sha = mod === null ? undefined : commits[mod]
    return {
      regulation,
      commit: sha === undefined ? null : commitOf(sha),
      frozen: sha !== undefined && isFrozen(sha),
    }
  })

  const commitViews: GameDataSource[] = [...new Set(Object.values(commits))]
    .map((sha) => ({
      ...commitOf(sha),
      frozen: isFrozen(sha),
      regulations: regulationViews
        .filter((view) => view.commit?.sha === sha)
        .map((view) => view.regulation),
    }))
    // Newest first; the sort is stable, so commits made at the same time keep their order.
    .sort((a, b) => dates[b.sha]!.localeCompare(dates[a.sha]!))

  return {
    myvgcVersion,
    dataVersion: makeDataVersion(showdownCommits(commits), correctionsHash(corrections)),
    regulations: regulationViews,
    commits: commitViews,
    balanceCorrections: corrections.map(correctionView),
  }
}

function correctionView(correction: BalanceCorrection): GameDataCorrection {
  const { field, from, to } = correction
  if ('species' in correction) {
    return {
      kind: 'species',
      name: displayName('species', correction.species),
      field,
      secondary: null,
      from,
      to,
    }
  }
  return {
    kind: 'move',
    name: displayName('move', correction.move),
    field,
    secondary: correction.secondary ?? null,
    from,
    to,
  }
}
