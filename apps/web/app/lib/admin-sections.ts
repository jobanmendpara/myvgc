// The sections of the Admin page (ADR 38), picked by `?section=` in the address.

/** The sections of the Admin page, in menu order. Users is the Superadmin's only. */
export const ADMIN_SECTIONS = [
  { key: 'regulations', label: 'Regulations' },
  { key: 'seasons', label: 'Seasons' },
  { key: 'users', label: 'Users', superadminOnly: true },
] as const
export type AdminSectionKey = (typeof ADMIN_SECTIONS)[number]['key']

/**
 * The sections to offer a viewer. `superadmin` says whether the viewer is the Superadmin; for
 * everyone else the Superadmin-only sections are left out.
 */
export const availableAdminSections = (superadmin: boolean) =>
  ADMIN_SECTIONS.filter((section) => superadmin || !('superadminOnly' in section))

/** The section to show for `?section=`: the first available one when it is missing, unknown or unavailable. */
export function adminSection(asked: string | undefined, superadmin: boolean): AdminSectionKey {
  const sections = availableAdminSections(superadmin)
  return (sections.find((section) => section.key === asked) ?? sections[0]!).key
}
