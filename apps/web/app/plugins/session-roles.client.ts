import { focusManager } from '@tanstack/vue-query'
import { checkSession } from '@/lib/live-session'

// A role granted or revoked by the Superadmin shows when the window regains focus, as the calendar
// does, not first on the next page change (DEV-449). Only the roles change here: another User or
// "logged out" is left to the auth middleware, which acts on it on the next page change.
export default defineNuxtPlugin(() => {
  const currentUser = useCurrentUser()
  const setSessionRoles = useSetSessionRoles()

  focusManager.subscribe(async (focused) => {
    if (!focused || !currentUser.value) return
    const check = await checkSession()
    if (check.kind === 'signed-in' && check.user.id === currentUser.value?.id)
      setSessionRoles(check)
  })
})
