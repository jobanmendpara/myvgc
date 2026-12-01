// A move's power and accuracy as MyVGC shows them, by one rule wherever a move shows them: its
// Pokédex entry, its Short card and a Pokémon build card's moves (DEV-354). The names list has
// only damaging moves' power and accuracy; the Pokédex's details have every move's category and
// accuracy (ADR 17). Either may not have arrived yet.
import type { PokedexMove } from './pokedex'
import type { MovePowerAccuracy } from './pokemon-type'

/** What a move's power and accuracy read as. */
export interface ShownPowerAccuracy {
  /** "40"; "Varies" for a damaging move with no set power (Low Kick); "—" for a status move. */
  power: string
  /** "100%"; "—" for a move that never misses. */
  accuracy: string
  /** Both in a few characters, as a build card's move shows them: "120/100", "—/100", "85/—". */
  short: string
  /** The same for screen readers, such as "Power 120, accuracy 100%". */
  label: string
}

/** Shown while neither the names list nor the Pokédex's details know the number yet. */
const UNKNOWN = '…'
const NONE = '—'

/**
 * A move's power and accuracy, from its entry in the names list's `powerAndAccuracy` and its
 * Pokédex details, either of which may be missing. The names list leaves out status moves, so a
 * move with details but no names-list entry has no power. Accuracy comes from the details when
 * they are in, and from the names list before that.
 */
export function movePowerAccuracy(
  known: MovePowerAccuracy | undefined,
  details?: Pick<PokedexMove, 'category' | 'accuracy'>,
): ShownPowerAccuracy {
  const power: number | 'varies' | 'none' | 'unknown' =
    details?.category === 'Status'
      ? 'none'
      : known
        ? (known.power ?? 'varies')
        : details
          ? 'none'
          : 'unknown'
  const rawAccuracy = details ? details.accuracy : known ? known.accuracy : undefined
  const accuracy: number | 'never-misses' | 'unknown' =
    rawAccuracy === undefined ? 'unknown' : (rawAccuracy ?? 'never-misses')

  const shownPower =
    power === 'varies'
      ? 'Varies'
      : power === 'none'
        ? NONE
        : power === 'unknown'
          ? UNKNOWN
          : String(power)
  const shownAccuracy =
    accuracy === 'never-misses' ? NONE : accuracy === 'unknown' ? UNKNOWN : `${accuracy}%`

  const shortPower =
    typeof power === 'number' ? String(power) : power === 'unknown' ? UNKNOWN : NONE
  const shortAccuracy =
    typeof accuracy === 'number' ? String(accuracy) : accuracy === 'unknown' ? UNKNOWN : NONE

  const powerLabel =
    power === 'varies'
      ? 'Power varies'
      : power === 'none'
        ? 'No power'
        : power === 'unknown'
          ? 'Power not loaded yet'
          : `Power ${power}`
  const accuracyLabel =
    accuracy === 'never-misses'
      ? 'never misses'
      : accuracy === 'unknown'
        ? 'accuracy not loaded yet'
        : `accuracy ${accuracy}%`

  return {
    power: shownPower,
    accuracy: shownAccuracy,
    short: `${shortPower}/${shortAccuracy}`,
    label: `${powerLabel}, ${accuracyLabel}`,
  }
}
