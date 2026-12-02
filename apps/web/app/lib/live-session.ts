import { authClient } from '@/lib/auth-client'
import { readSessionCheck, type SessionCheck } from '@/lib/session-check'

// How long to wait for the API before treating it as unreachable. Without a limit, an API that
// isn't running (for example in `pnpm dev`) leaves every page blank.
const SESSION_TIMEOUT_MS = 8_000

/** Asks the server who is signed in. Never throws: no answer reads as unreachable. */
export async function checkSession(): Promise<SessionCheck> {
  try {
    return readSessionCheck(
      await authClient.getSession({ fetchOptions: { timeout: SESSION_TIMEOUT_MS } }),
    )
  } catch {
    return readSessionCheck(undefined)
  }
}
