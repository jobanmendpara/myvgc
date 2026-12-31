// Loads the UAT install's fixed seed over HTTPS (ADR 49, MYVGC-891). It is the data `pnpm preview`
// seeds (preview-seed.ts), sent to the hosted UAT app through its public API, so it needs no
// database access and nothing in the image:
//
//   UAT_SEED_PASSWORD=… pnpm --filter @myvgc/api seed:uat https://uat.myvgc.app
//
// UAT needs ALLOW_SIGNUPS=true, which the smoke test needs too. The loader signs up two accounts,
// `preview@example.com` (with the data) and `plain@example.com`, both with UAT_SEED_PASSWORD.
// preview is an Admin only if it is the install's first account; on a rebuilt UAT the maintainer's
// own account comes first (docs/wiki/rebuilding-uat.md). It never touches the Superadmin, which the
// `superadmin` command set up. It refuses any address whose first label isn't `uat`, so it can't
// reach Production, and it runs once: a second run fails at the first sign-up. Nothing here comes
// from Production, so no real User's details can reach UAT. Tested by test/seed-uat.test.ts.
import { pathToFileURL } from 'node:url'
import { type CalendarDate, today } from '@myvgc/core'
import {
  PREVIEW_EMAIL,
  PREVIEW_PASSWORD,
  PREVIEW_PLAIN_EMAIL,
  type Requester,
  type SeededPage,
  cookieOf,
  seedAccount,
  signUpAs,
} from './preview-seed'

export const MIN_PASSWORD_LENGTH = 12

/** The address to seed, or an error saying why it isn't a UAT install's. */
export function uatAddress(raw: string | undefined): URL {
  if (!raw) throw new Error('Give the UAT address, such as https://uat.myvgc.app')
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`"${raw}" is not an address.`)
  }
  if (url.protocol !== 'https:') throw new Error('The UAT address must start with https://')
  if (url.hostname.split('.')[0] !== 'uat') {
    throw new Error(`${url.hostname} is not a UAT address: its first label must be "uat".`)
  }
  return url
}

/** The password for the seeded accounts, or an error saying why it won't do. */
export function seedPassword(raw: string | undefined): string {
  if (!raw) throw new Error('Set UAT_SEED_PASSWORD to the password for the seeded accounts.')
  if (raw.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`UAT_SEED_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  }
  if (raw === PREVIEW_PASSWORD) {
    throw new Error('UAT_SEED_PASSWORD must not be the preview password, which is in the repo.')
  }
  return raw
}

/** Signs up the two accounts and fills the first one's, through `requester`, as of `today`. */
export async function seedUat(options: {
  requester: Requester
  appUrl: string
  password: string
  today: CalendarDate
}): Promise<SeededPage[]> {
  const { requester, appUrl, password } = options
  const signUp = await signUpAs(requester, appUrl, PREVIEW_EMAIL, 'Preview', password)
  if (!signUp.ok) {
    throw new Error(
      `Signing up ${PREVIEW_EMAIL} failed (${signUp.status}). The loader runs once, on a UAT ` +
        'whose ALLOW_SIGNUPS is true and that has no such account yet.',
    )
  }
  const pages = await seedAccount(requester, appUrl, cookieOf(signUp), options.today)
  const plain = await signUpAs(requester, appUrl, PREVIEW_PLAIN_EMAIL, 'Plain', password)
  if (!plain.ok) throw new Error(`Signing up ${PREVIEW_PLAIN_EMAIL} failed (${plain.status}).`)
  return pages
}

/** Requests to an installed app over HTTPS. */
export function overHttps(base: URL): Requester {
  return {
    request: (path, init) =>
      fetch(new URL(path, base), { ...init, signal: AbortSignal.timeout(60_000) }),
  }
}

async function main() {
  const base = uatAddress(process.argv[2])
  const password = seedPassword(process.env.UAT_SEED_PASSWORD)
  const appUrl = base.origin
  console.log(`Seeding ${appUrl} …`)
  const pages = await seedUat({ requester: overHttps(base), appUrl, password, today: today() })
  console.log(`Done. Log in as ${PREVIEW_EMAIL} (with the data) or ${PREVIEW_PLAIN_EMAIL}.`)
  for (const { label, path } of pages) console.log(`  ${label}: ${appUrl}${path}`)
  console.log('Leave ALLOW_SIGNUPS true on UAT: the smoke test needs it.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
}
