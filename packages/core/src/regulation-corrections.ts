// Regulation corrections (ADR 40): moves and abilities Showdown has taken out of an older
// Regulation that the extracted data still allows, set by hand until the Data bump that brings the
// change (ADR 41). Legality treats each one as not in that Regulation, as Showdown marks it
// (`isNonstandard`). A test checks each against the extracted data, so it fails once the data
// agrees and the correction is removed in that bump.
import type { ChampionsMod } from './calendar'

/** What a Regulation correction names. */
export type CorrectedKind = 'move' | 'ability'

/** A move or ability, by its Showdown ID, that a Regulation's mod doesn't have. */
export interface RegulationCorrection {
  mod: ChampionsMod
  kind: CorrectedKind
  id: string
}

/** None today: the data at Showdown `992df22b` has every change set here by hand before. */
export const REGULATION_CORRECTIONS: readonly RegulationCorrection[] = []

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

/** What the extracted data has for a correction's entry, in that mod. */
export interface UpstreamEntry {
  id: string
  exists: boolean
  isNonstandard?: string | null
}

const correctionName = ({ mod, kind, id }: RegulationCorrection) => `${kind} ${id} in ${mod}`

/**
 * Every correction that no longer has work to do, each with its reason, given what the extracted
 * data has for its entry. Two corrections naming the same entry are a problem too.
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
      return [`${name}: the extracted data has no such ${correction.kind}.`]
    }
    if (entry.isNonstandard) return [`${name}: the Data bump has this now: remove the correction.`]
    return []
  })
}
