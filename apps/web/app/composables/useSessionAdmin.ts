import type { SessionCheck } from '@/lib/session-check'

/**
 * Whether the User the app is open as is an Admin or the Superadmin (ADR 38), as the live session
 * last said. Set by the auth middleware and again when the window regains focus; `false` when
 * logged out or when the app opened with no signal, since the role is never kept on the device
 * (DEV-452). The API is the real guard.
 */
export function useSessionAdmin() {
  return useState<boolean>('session-admin', () => false)
}

/** Whether the User the app is open as is the Superadmin, as the live session last said. */
export function useSessionSuperadmin() {
  return useState<boolean>('session-superadmin', () => false)
}

/** Takes the roles from the live session's answer; anything but "signed in" means neither. */
export function useSetSessionRoles() {
  const admin = useSessionAdmin()
  const superadmin = useSessionSuperadmin()
  return (check: SessionCheck) => {
    admin.value = check.kind === 'signed-in' && check.admin
    superadmin.value = check.kind === 'signed-in' && check.superadmin
  }
}
