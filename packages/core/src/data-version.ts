import commits from '../data/showdown/commits.json' with { type: 'json' }
import { BALANCE_CORRECTIONS, type BalanceCorrection } from './balance-corrections'
import { shortCommit } from './showdown-commits'

// Which Pokémon data this build serves: the Showdown commit it was extracted from (ADR 41) and
// the Balance corrections applied on top. Devices key their copies of the names list and the
// Pokédex by it (ADR 17), so a release with new data is fetched on the next visit rather than a
// day later. It reads only the list of commits, not the data itself, so the web app can import
// this without Showdown's data.

/** A short, stable hash of `text` (FNV-1a, 32 bits, as 8 hex digits). */
export function shortHash(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** Joins the Showdown commits and the Balance corrections' hash into one data version. */
export function makeDataVersion(commitHashes: string[], correctionsHash: string): string {
  return [...commitHashes, correctionsHash].filter(Boolean).join('+')
}

/** The Balance corrections' hash, or empty while there are none (ADR 36). */
export function correctionsHash(corrections: readonly BalanceCorrection[]): string {
  return corrections.length ? shortHash(JSON.stringify(corrections)) : ''
}

/**
 * Each Showdown commit the data came from, shortened, once. A frozen Regulation's mod keeps its
 * own, so there are two once the others have moved past it.
 */
export function showdownCommits(byMod: Readonly<Record<string, string>>): string[] {
  const inModOrder = Object.keys(byMod)
    .sort()
    .map((mod) => shortCommit(byMod[mod]!))
  return [...new Set(inModOrder)]
}

/** The data version for the extracted Showdown data and a table of Balance corrections. */
export function dataVersionWith(corrections: readonly BalanceCorrection[]): string {
  return makeDataVersion(showdownCommits(commits), correctionsHash(corrections))
}

/** The data version of this build, such as `a78551b0+1a2b3c4d`. */
export const DATA_VERSION = dataVersionWith(BALANCE_CORRECTIONS)
