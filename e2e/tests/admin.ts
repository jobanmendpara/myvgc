/** An Admin named by the environment, such as `pnpm preview`'s Superadmin, if any. */
export function adminFromEnvironment(): { login: string; password: string } | undefined {
  const login = process.env.SMOKE_ADMIN_LOGIN
  const password = process.env.SMOKE_ADMIN_PASSWORD
  return login && password ? { login, password } : undefined
}

/** The Admin the smoke test logs in as: the environment's, or the one `global-setup.ts` signs up. */
export const ADMIN = adminFromEnvironment() ?? {
  login: 'smoke-admin@example.com',
  password: 'smoke-test-password',
}
