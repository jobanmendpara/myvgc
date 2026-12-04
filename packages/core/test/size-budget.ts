import { gzipSync } from 'node:zlib'
import { type ChampionsNames, NAME_KINDS } from '../src'

/**
 * A payload's gzipped bytes for each species or form, move, item and ability in the names list. A
 * size budget in these grows with a Regulation that adds entries, and still fails when what is sent
 * for each one gets heavier (DEV-478).
 */
export function gzippedBytesPerEntry(payload: unknown, names: ChampionsNames): number {
  const entries = NAME_KINDS.reduce((sum, kind) => sum + Object.keys(names[kind]).length, 0)
  return gzipSync(JSON.stringify(payload)).length / entries
}
