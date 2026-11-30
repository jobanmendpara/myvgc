import corePackage from '../package.json' with { type: 'json' }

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

/**
 * The Balance corrections' hash. Empty until the Balance corrections table exists: DEV-375 sets it
 * to `shortHash(JSON.stringify(<the table>))`.
 */
const CORRECTIONS_HASH = ''

/** The data version of this build, such as `0.10.13+0.10.13+1a2b3c4d`. */
export const DATA_VERSION = makeDataVersion(
  [corePackage.dependencies['@pkmn/dex'], corePackage.dependencies['@pkmn/mods']],
  CORRECTIONS_HASH,
)
