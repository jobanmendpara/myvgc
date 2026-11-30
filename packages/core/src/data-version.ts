import corePackage from '../package.json' with { type: 'json' }
import { BALANCE_CORRECTIONS, type BalanceCorrection } from './balance-corrections'

// Which Pokémon data this build serves: the pinned @pkmn versions (ADR 12) and the Balance
// corrections applied on top of them. Devices key their copies of the names list and the
// Pokédex by it (ADR 17), so a release with new data is fetched on the next visit rather than a
// day later. The versions come from this package's own `package.json` at build time, never from
// `node_modules`, so the web app can import this without Showdown's data.

/** A short, stable hash of `text` (FNV-1a, 32 bits, as 8 hex digits). */
export function shortHash(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** Joins the pinned versions and the Balance corrections' hash into one data version. */
export function makeDataVersion(pkmnVersions: string[], correctionsHash: string): string {
  return [...pkmnVersions, correctionsHash].filter(Boolean).join('+')
}

/** The Balance corrections' hash, or empty while there are none (ADR 36). */
export function correctionsHash(corrections: readonly BalanceCorrection[]): string {
  return corrections.length ? shortHash(JSON.stringify(corrections)) : ''
}

/** The data version for the pinned @pkmn versions and a table of Balance corrections. */
export function dataVersionWith(corrections: readonly BalanceCorrection[]): string {
  return makeDataVersion(
    [corePackage.dependencies['@pkmn/dex'], corePackage.dependencies['@pkmn/mods']],
    correctionsHash(corrections),
  )
}

/** The data version of this build, such as `0.10.13+0.10.13+1a2b3c4d`. */
export const DATA_VERSION = dataVersionWith(BALANCE_CORRECTIONS)
