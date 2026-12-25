import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { request } from '@playwright/test'
import { ADMIN, adminFromEnvironment } from './admin'

/**
 * Sets up the smoke test's Admin before any test runs, unless SMOKE_ADMIN_LOGIN and
 * SMOKE_ADMIN_PASSWORD name one.
 *
 * First it signs up an account of its own. On a fresh install, as in CI, the first account becomes
 * an Admin (ADR 38), so this keeps that role from a User the tests expect to be plain.
 *
 * Then, if SMOKE_SUPERADMIN_COMMAND says how to run the `superadmin` command on the app under
 * test, it pipes a new password into it and the Admin steps log in as the Superadmin, on a used
 * database as on a fresh one. That resets the install's Superadmin password. Without the command
 * the Admin steps use the first account, and skip where it isn't an Admin.
 */
export default async function globalSetup() {
  if (adminFromEnvironment()) return
  const api = await request.newContext({
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    // A client of its own for the sign-up limit (see client.ts).
    extraHTTPHeaders: { 'x-forwarded-for': '198.19.0.1' },
  })
  try {
    await api.post('/api/auth/sign-up/email', {
      data: { email: ADMIN.login, password: ADMIN.password, name: 'smoke-admin' },
    })
  } finally {
    await api.dispose()
  }
  const command = process.env.SMOKE_SUPERADMIN_COMMAND
  if (command) setUpSuperadmin(command)
}

/** Runs the command from the repository's root, then names the Superadmin to the workers. */
function setUpSuperadmin(command: string) {
  const password = randomBytes(24).toString('base64url')
  execSync(command, {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    input: password,
    stdio: ['pipe', 'inherit', 'inherit'],
    timeout: 60_000,
  })
  process.env.SMOKE_ADMIN_LOGIN = 'superadmin'
  process.env.SMOKE_ADMIN_PASSWORD = password
}
