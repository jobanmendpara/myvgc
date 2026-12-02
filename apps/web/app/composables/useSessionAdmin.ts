/**
 * Whether the User the app is open as is an Admin or the Superadmin (ADR 38), as the live session
 * last said. Set by the auth middleware; `false` when logged out or when the app opened with no
 * signal, since the role is never kept on the device (DEV-452). The API is the real guard.
 */
export function useSessionAdmin() {
  return useState<boolean>('session-admin', () => false)
}
