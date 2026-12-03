// Regulation corrections (ADR 40): moves and abilities Showdown has taken out of an older
// Regulation that @pkmn's data still allows, set by hand until @pkmn publishes the change.
// Legality treats each one as not in that Regulation, as Showdown marks it (`isNonstandard`). A
// test checks each against @pkmn's data, so it fails once @pkmn agrees and the correction is
// removed in that bump.
import type { ChampionsMod } from './calendar'

/** What a Regulation correction names. */
export type CorrectedKind = 'move' | 'ability'

/** A move or ability, by its Showdown ID, that a Regulation's mod doesn't have. */
export interface RegulationCorrection {
  mod: ChampionsMod
  kind: CorrectedKind
  id: string
}

// Showdown's "Preserve Regulation M-B for VGC 2026" (smogon/pokemon-showdown#12525, dd7a835c,
// 2026-12-03), after @pkmn 0.11.0. Slash was made usable, and the Pokémon who alone learn the other
// moves or have Aura Guard (Mega Lucario Z) were added, by Version 1.2.0 on 2026-09-09, the first
// day of M-C (DEV-474).
const NOT_IN_M_B_MOVES = [
  'courtchange',
  'doubleshock',
  'drumbeating',
  'glaiverush',
  'jawlock',
  'milkdrink',
  'overdrive',
  'pyroball',
  'revivalblessing',
  'shiftgear',
  'slash',
  'snipeshot',
  'zingzap',
]

export const REGULATION_CORRECTIONS: readonly RegulationCorrection[] = [
  ...NOT_IN_M_B_MOVES.map((id) => ({ mod: 'championsregmb' as const, kind: 'move' as const, id })),
  { mod: 'championsregmb', kind: 'ability', id: 'auraguard' },
]

/** Whether a Regulation correction takes a move or ability out of a mod. */
export function correctedOut(
  mod: ChampionsMod,
  kind: CorrectedKind,
  id: string,
  corrections: readonly RegulationCorrection[] = REGULATION_CORRECTIONS,
): boolean {
  return corrections.some(
    (correction) => correction.mod === mod && correction.kind === kind && correction.id === id,
  )
}

/** What @pkmn's data has for a correction's entry, in that mod. */
export interface UpstreamEntry {
  id: string
  exists: boolean
  isNonstandard?: string | null
}

const correctionName = ({ mod, kind, id }: RegulationCorrection) => `${kind} ${id} in ${mod}`

/**
 * Every correction that no longer has work to do, each with its reason, given what @pkmn's data
 * has for its entry. Two corrections naming the same entry are a problem too.
 */
export function regulationCorrectionProblems(
  corrections: readonly RegulationCorrection[],
  upstream: (correction: RegulationCorrection) => UpstreamEntry,
): string[] {
  const seen = new Set<string>()
  return corrections.flatMap((correction) => {
    const name = correctionName(correction)
    if (seen.has(name)) return [`${name}: another correction names this too.`]
    seen.add(name)
    const entry = upstream(correction)
    if (!entry.exists || entry.id !== correction.id) {
      return [`${name}: @pkmn's data has no such ${correction.kind}.`]
    }
    if (entry.isNonstandard) return [`${name}: @pkmn has this now: remove the correction.`]
    return []
  })
}
