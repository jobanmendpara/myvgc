// Pages that show one section at a time, chosen from a side menu through `?section=` (the Admin
// page, ADR 38, and the Settings page).

/**
 * The section to show for `?section=`: the asked one, or the first when it is missing or unknown.
 * A page whose sections depend on the viewer passes only the ones it offers.
 */
export function pickSection<S extends { readonly key: string }>(
  sections: readonly S[],
  asked: string | undefined,
): S['key'] {
  return (sections.find((section) => section.key === asked) ?? sections[0]!).key
}

/** The sections of the Settings page, in menu order. The keys are also the section ids. */
export const SETTINGS_SECTIONS = [
  { key: 'account', label: 'Account' },
  { key: 'player-details', label: 'Player details' },
  { key: 'your-data', label: 'Your data' },
  { key: 'appearance', label: 'Appearance' },
] as const
export type SettingsSectionKey = (typeof SETTINGS_SECTIONS)[number]['key']

/**
 * The Settings section to show, from `?section=` and the address's hash. `?section=` wins when
 * it is there; otherwise an old `/settings#player-details` link opens its section. Anything
 * unknown shows Account.
 */
export function settingsSection(
  sectionQuery: string | undefined,
  hash: string,
): SettingsSectionKey {
  return pickSection(SETTINGS_SECTIONS, sectionQuery ?? hash.replace(/^#/, ''))
}
