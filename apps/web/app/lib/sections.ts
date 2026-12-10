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
