// The sections of the Settings page, picked by `?section=` in the address.
import type { LocationQueryValue } from 'vue-router'
import { pickSection } from './sections'

/** The sections of the Settings page, in menu order. The keys are also the section ids. */
export const SETTINGS_SECTIONS = [
  { key: 'account', label: 'Account' },
  { key: 'player-details', label: 'Player details' },
  { key: 'your-data', label: 'Your data' },
  { key: 'appearance', label: 'Appearance' },
] as const
export type SettingsSectionKey = (typeof SETTINGS_SECTIONS)[number]['key']

/**
 * The Settings section to show, from `?section=` (`asked`, as the router gives it) and the
 * address's hash. A `?section=` that is there beats the hash, even a bare or repeated one, and
 * shows Account unless it is one single known key. Without it, an old `/settings#player-details`
 * link opens its section. Anything unknown shows Account.
 */
export function settingsSection(
  asked: LocationQueryValue | LocationQueryValue[] | undefined,
  hash: string,
): SettingsSectionKey {
  if (asked === undefined) return pickSection(SETTINGS_SECTIONS, hash.replace(/^#/, ''))
  return pickSection(SETTINGS_SECTIONS, typeof asked === 'string' ? asked : undefined)
}
