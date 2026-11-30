import { DATA_VERSION, type Pokedex } from '@myvgc/core/schema'
import { deviceStore } from './device-database'

// The Pokédex's details kept on this device (ADR 17), so the Pokédex and detail tooltips work
// with no signal. Like the names list it is the same for every User, so its key has no User in
// it, and it is refreshed at most once a day when the server can be reached, or at once when it
// was saved under another data version (new Pokémon data in a release).

/** Bump when the shape of `GET /api/pokedex` changes, so an older copy on a device is ignored. */
export const POKEDEX_VERSION = '2'

const DAY = 24 * 60 * 60 * 1000

interface SavedPokedex {
  savedAt: number
  /** The data version the copy was saved under; copies saved before it existed have none. */
  dataVersion?: string
  pokedex: Pokedex
}

const store = deviceStore<SavedPokedex>('pokedex')

function isSavedPokedex(value: unknown): value is SavedPokedex {
  const saved = value as SavedPokedex | undefined
  return (
    typeof saved?.savedAt === 'number' &&
    (['species', 'moves', 'items', 'abilities', 'learnsets'] as const).every(
      (part) => typeof saved.pokedex?.[part] === 'object',
    )
  )
}

async function saved(): Promise<SavedPokedex | undefined> {
  try {
    const value = await store.get(POKEDEX_VERSION)
    return isSavedPokedex(value) ? value : undefined
  } catch {
    return undefined
  }
}

async function save(pokedex: Pokedex) {
  try {
    // Only the current version is kept: an older one would never be read again.
    await store.clear()
    await store.set(POKEDEX_VERSION, { savedAt: Date.now(), dataVersion: DATA_VERSION, pokedex })
  } catch {
    // Storage can't be written: the Pokédex just needs a signal next time.
  }
}

/**
 * The Pokédex's details: the copy on the device while it is less than a day old and saved under
 * this build's data version, otherwise a fresh one from `fetchPokedex`, which is then kept. When
 * that fetch fails, an older copy is used if the device has one; with none, it fails as the fetch
 * did.
 */
export async function loadPokedex(fetchPokedex: () => Promise<Pokedex>): Promise<Pokedex> {
  const copy = await saved()
  if (copy?.dataVersion === DATA_VERSION && Date.now() - copy.savedAt < DAY) return copy.pokedex
  try {
    const pokedex = await fetchPokedex()
    await save(pokedex)
    return pokedex
  } catch (error) {
    if (copy) return copy.pokedex
    throw error
  }
}

/** Removes the copy on this device. */
export async function forgetPokedex() {
  await store.clear()
}
