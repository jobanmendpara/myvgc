import { type ChampionsNames, DATA_VERSION, NAME_KINDS } from '@myvgc/core/schema'
import { readStored, removeStored, writeStored } from './storage'

// The names list kept on this device (ADR 17), so pickers work with no signal. It is the same for
// every User, so its key has no User in it. It is refreshed at most once a day when the server
// can be reached, or at once when it was saved under another data version (new Pokémon data in a
// release); with no signal, the copy is used whatever its age or data version.

// Bump when the shape of the names list changes, so old copies on devices are ignored.
export const NAMES_STORAGE_KEY = 'myvgc-names-v4'
const OLD_STORAGE_KEYS = ['myvgc-names-v1', 'myvgc-names-v2', 'myvgc-names-v3']
const DAY = 24 * 60 * 60 * 1000

interface StoredNames {
  savedAt: number
  /** The data version the copy was saved under; copies saved before it existed have none. */
  dataVersion?: string
  names: ChampionsNames
}

function readStoredNames(): StoredNames | undefined {
  OLD_STORAGE_KEYS.forEach(removeStored)
  try {
    const parsed = JSON.parse(readStored(NAMES_STORAGE_KEY) ?? 'null') as StoredNames | null
    const complete =
      typeof parsed?.savedAt === 'number' &&
      typeof parsed.names?.abilitiesBySpecies === 'object' &&
      typeof parsed.names?.baseStats === 'object' &&
      typeof parsed.names?.typesBySpecies === 'object' &&
      typeof parsed.names?.moveTypes === 'object' &&
      typeof parsed.names?.powerAndAccuracy === 'object' &&
      NAME_KINDS.every((kind) => typeof parsed.names?.[kind] === 'object')
    return complete ? parsed : undefined
  } catch {
    return undefined
  }
}

// Read from storage once per page load; after that the query cache holds the list.
// `null` means not read yet.
let storedNames: StoredNames | undefined | null = null
function cached(): StoredNames | undefined {
  if (storedNames === null) storedNames = readStoredNames()
  return storedNames
}

/** Drops the copy kept on this device, so local data stays disposable (ADR 17). */
export function forgetChampionsNames() {
  removeStored(NAMES_STORAGE_KEY)
  OLD_STORAGE_KEYS.forEach(removeStored)
  storedNames = undefined
}

/**
 * The names list's query: the copy on the device is shown at once, and `fetchNames` runs when it
 * is a day old or was saved under another data version. A fresh list is kept on the device; when
 * the fetch fails, the copy stays in use.
 */
export function namesQuery(fetchNames: () => Promise<ChampionsNames>) {
  return {
    queryKey: ['names'],
    queryFn: async () => {
      const names = await fetchNames()
      const saved: StoredNames = { savedAt: Date.now(), dataVersion: DATA_VERSION, names }
      writeStored(NAMES_STORAGE_KEY, JSON.stringify(saved))
      return names
    },
    initialData: () => cached()?.names,
    // A copy from another data version counts as saved at the start of time, so it is stale.
    initialDataUpdatedAt: () => {
      const copy = cached()
      return copy?.dataVersion === DATA_VERSION ? copy.savedAt : 0
    },
    staleTime: DAY,
    gcTime: Infinity,
  }
}
