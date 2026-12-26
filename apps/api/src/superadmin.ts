// The `superadmin` command (ADR 38): creates the Superadmin, or resets its password. Run it where
// the app runs, with the app's settings:
//
//   docker compose exec -it app node apps/api/dist/superadmin.js   (a self-hosted install)
//   pnpm --filter @myvgc/api superadmin                          (development)
//
// In a terminal it asks for the password twice and never echoes it. Without one, it reads the
// password from stdin, one line, so a script such as the smoke test's can set it up. It applies
// the migrations first, so it works on an install whose app has never started.
import { fileURLToPath } from 'node:url'
import { createAuth } from './auth'
import { loadConfig } from './config'
import { connectPostgres, migratePostgres } from './db/client'
import { SUPERADMIN_USERNAME } from './roles'
import { setUpSuperadmin } from './superadmin-account'
import { pipedPassword } from './superadmin-password'

// One folder below apps/api, as source (src/superadmin.ts) and bundled (dist/superadmin.js).
const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url))

/** Reads a line from the terminal without showing what is typed. */
function askHidden(question: string): Promise<string> {
  const { stdin, stdout } = process
  return new Promise((resolve, reject) => {
    let value = ''
    const finish = () => {
      stdin.off('data', onData)
      stdin.setRawMode(false)
      stdin.pause()
      stdout.write('\n')
    }
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          finish()
          resolve(value)
          return
        }
        if (char === '\u0003' || char === '\u0004') {
          finish()
          reject(new Error('Cancelled.'))
          return
        }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1)
        else value += char
      }
    }
    // Echo goes off before the question shows, so nothing typed early is echoed.
    stdin.setRawMode(true)
    stdin.setEncoding('utf8')
    stdin.on('data', onData)
    stdin.resume()
    stdout.write(question)
  })
}

/** The new password: typed twice in a terminal, or piped in without one. */
async function newPassword() {
  if (!process.stdin.isTTY) return pipedPassword(process.stdin)
  const password = await askHidden(`New password for ${SUPERADMIN_USERNAME}: `)
  if ((await askHidden('Type it again: ')) !== password) {
    throw new Error("The passwords don't match; nothing was changed.")
  }
  return password
}

async function main() {
  const config = loadConfig()
  const password = await newPassword()

  await migratePostgres(config.DATABASE_URL, migrationsFolder)
  const { db, close } = connectPostgres(config.DATABASE_URL)
  try {
    const auth = createAuth({
      db,
      secret: config.BETTER_AUTH_SECRET,
      appUrl: config.APP_URL,
      allowSignups: config.ALLOW_SIGNUPS,
    })
    const result = await setUpSuperadmin(auth, password)
    console.log(
      result === 'created'
        ? `Created ${SUPERADMIN_USERNAME}. Log in with the username ${SUPERADMIN_USERNAME}.`
        : `Reset ${SUPERADMIN_USERNAME}'s password and logged it out everywhere.`,
    )
  } finally {
    await close()
  }
}

main().catch((error: unknown) => {
  // A readable message for self-hosters, not a stack trace.
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
