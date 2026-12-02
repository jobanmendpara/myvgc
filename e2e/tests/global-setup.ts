import { request } from '@playwright/test'
import { ADMIN, adminFromEnvironment } from './admin'

/**
 * Signs up the smoke test's Admin before any test runs. On a fresh install, as in CI, the first
 * account becomes an Admin (ADR 38), so this one must come first. Against an install that already
 * has Users it is a plain User, or already exists; the Admin test then skips, unless
 * SMOKE_ADMIN_LOGIN and SMOKE_ADMIN_PASSWORD name an Admin to use instead.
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
}
