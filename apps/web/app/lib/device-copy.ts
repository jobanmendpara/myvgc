import { DATA_VERSION } from '@myvgc/core/schema'

// The rule shared by the copies of server data kept on this device (ADR 17), such as the names
// list and the Pokédex: a copy is fresh while it was saved under this build's data version and is
// under a day old. Otherwise it is fetched again, and the old copy stays in use if that fails.

/** How long a copy on the device stays fresh. */
export const DAY = 24 * 60 * 60 * 1000

/** What every copy on the device records about when it was saved. */
export interface DeviceCopy {
  savedAt: number
  /** The data version the copy was saved under; copies saved before it existed have none. */
  dataVersion?: string
}

/** The fields for a copy saved now. */
export function savedNow(): DeviceCopy {
  return { savedAt: Date.now(), dataVersion: DATA_VERSION }
}

/**
 * When the copy counts as saved: its `savedAt` under this build's data version, otherwise the start
 * of time, so a copy from another data version (or no copy) is stale.
 */
export function countsAsSavedAt(copy: DeviceCopy | undefined): number {
  return copy?.dataVersion === DATA_VERSION ? copy.savedAt : 0
}

/** Whether the copy can be used without fetching again. */
export function isFresh(copy: DeviceCopy | undefined): boolean {
  return Date.now() - countsAsSavedAt(copy) < DAY
}
