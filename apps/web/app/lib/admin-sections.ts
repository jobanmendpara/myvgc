// The sections of the Admin page (ADR 38), picked by `?section=` in the address.
import { pickSection } from './sections'

/** The sections of the Admin page, in menu order. Game data is read only, for every Admin; Users is the Superadmin's only. */
export const ADMIN_SECTIONS = [
  { key: 'regulations', label: 'Regulations' },
  { key: 'seasons', label: 'Seasons' },
  { key: 'game-data', label: 'Game data' },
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
  return pickSection(availableAdminSections(superadmin), asked)
}
