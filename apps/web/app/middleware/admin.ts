// The Admin page is for an Admin or the Superadmin (ADR 38): anyone else goes to the Dashboard.
// Runs after the auth middleware, which reads the role from the live session. The API is the
// real guard and answers 403.
export default defineNuxtRouteMiddleware(() => {
  if (!useSessionAdmin().value) return navigateTo('/dashboard')
})
