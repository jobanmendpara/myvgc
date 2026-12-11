import type { ChampionsMod } from './calendar'

// The Showdown commits the data is extracted from (ADR 41): which mods are frozen, which commit the
// rest are pinned at, and how a commit is shortened. Shared by the extraction scripts, the Data
// version and the Admin page's Game data section. It imports only types, so the scripts can run it
// with plain `node`.

/** A full Showdown commit hash. */
export const FULL_HASH = /^[0-9a-f]{40}$/

/** A mod held at a commit of its own (ADR 41). */
export interface FrozenMod {
  commit: string
  /** Showdown's mod that held the Regulation at that commit. */
  showdownMod: string
}

export const FROZEN_MODS: Readonly<Partial<Record<ChampionsMod, FrozenMod>>> = {
  // M-C, which Showdown gave no mod of its own: `champions` at the commit @pkmn 0.11.0 imported.
  // Once Showdown has a mod for M-C, remove this entry so M-C follows it.
  championsregmc: { commit: 'a78551b070769eb22e5261bb220d21153bf5788c', showdownMod: 'champions' },
}

/**
 * The Showdown commit the data is pinned at: the one every mod that isn't frozen came from, given
 * `recorded`, the commits in `data/showdown/commits.json`.
 */
export function pinnedCommit(recorded: Readonly<Record<string, string>>): string {
  const pinned = Object.entries(recorded).find(([mod]) => !Object.hasOwn(FROZEN_MODS, mod))?.[1]
  if (!pinned || !FULL_HASH.test(pinned)) {
    throw new Error('Every recorded mod is frozen or has no commit, so there is no pin.')
  }
  return pinned
}

/** A commit's first 8 characters, as the Data version names it. */
export const shortCommit = (sha: string) => sha.slice(0, 8)
