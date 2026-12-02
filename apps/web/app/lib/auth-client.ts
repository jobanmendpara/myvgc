import { inferAdditionalFields, usernameClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/vue'

// The API serves the web app, and Nuxt proxies /api in development, so auth is always
// on the page's own origin.
export const authClient = createAuthClient({
  baseURL: typeof window === 'undefined' ? undefined : window.location.origin,
  basePath: '/api/auth',
  // The session carries the User's role, `admin` or `user` (ADR 38). Better Auth's admin
  // endpoints are closed, so there is no admin client: the role is read, never set, from here.
  // Only the Superadmin has a username, and signs in with it; nobody sets one from here.
  plugins: [
    inferAdditionalFields({ user: { role: { type: 'string', input: false } } }),
    usernameClient({ displayUsername: false }),
  ],
})
