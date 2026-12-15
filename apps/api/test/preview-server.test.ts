import { type ChildProcess, spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { cookieFrom } from './app'

// `pnpm preview`'s API (#875): it boots PGlite and seeds, so each case takes a while.
const BOOT_TIMEOUT_MS = 120_000

const API_DIR = fileURLToPath(new URL('..', import.meta.url))

let child: ChildProcess | undefined
let dir: string | undefined
afterEach(async () => {
  if (child && child.exitCode === null) {
    const exited = new Promise((resolve) => child!.once('exit', resolve))
    child.kill('SIGTERM')
    await exited
  }
  child = undefined
  if (dir) rmSync(dir, { recursive: true, force: true })
  dir = undefined
})

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number }
      server.close(() => resolve(port))
    })
  })
}

/** Boots preview-server.ts with `releaseVersion` as MYVGC_RELEASE_VERSION (left unset for undefined),
 * and returns what it reports about the Release version, once it has seeded and listens. */
async function bootPreview(releaseVersion: string | undefined) {
  const port = await freePort()
  dir = mkdtempSync(join(tmpdir(), 'myvgc-preview-server-'))
  const seedFile = join(dir, 'seed.json')
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PORT: String(port),
    APP_URL: 'http://localhost:3000',
    SEED_FILE: seedFile,
  }
  delete env.MYVGC_RELEASE_VERSION
  if (releaseVersion !== undefined) env.MYVGC_RELEASE_VERSION = releaseVersion
  let log = ''
  child = spawn(join(API_DIR, 'node_modules/.bin/tsx'), ['scripts/preview-server.ts'], {
    cwd: API_DIR,
    env,
    stdio: 'pipe',
  })
  child.stdout?.on('data', (chunk) => (log += chunk))
  child.stderr?.on('data', (chunk) => (log += chunk))

  const base = `http://localhost:${port}`
  const deadline = Date.now() + BOOT_TIMEOUT_MS - 10_000
  let health: Response | undefined
  while (!health && Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`preview-server exited early:\n${log}`)
    health = await fetch(`${base}/api/health`).catch(() => undefined)
    if (!health) await new Promise((resolve) => setTimeout(resolve, 250))
  }
  if (!health) throw new Error(`preview-server didn't answer in time:\n${log}`)

  // The seeded User is the first account, so an Admin, who can read the Game data section.
  const seed = JSON.parse(readFileSync(seedFile, 'utf8')) as { email: string; password: string }
  const signIn = await fetch(`${base}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
    body: JSON.stringify({ email: seed.email, password: seed.password }),
  })
  const gameData = await fetch(`${base}/api/admin/game-data`, {
    headers: { cookie: cookieFrom(signIn) },
  })
  return {
    healthVersion: ((await health.json()) as { version: string | null }).version,
    myvgcVersion: ((await gameData.json()) as { myvgcVersion: string | null }).myvgcVersion,
  }
}

describe('the preview API', () => {
  it(
    'reports the Release version from MYVGC_RELEASE_VERSION on health and in Game data',
    async () => {
      expect(await bootPreview('0.3.8')).toEqual({ healthVersion: '0.3.8', myvgcVersion: '0.3.8' })
    },
    BOOT_TIMEOUT_MS,
  )

  it.each([
    ['unset', undefined],
    ['blank', '  '],
  ])(
    'is an unreleased build when MYVGC_RELEASE_VERSION is %s',
    async (_how, value) => {
      expect(await bootPreview(value)).toEqual({ healthVersion: null, myvgcVersion: null })
    },
    BOOT_TIMEOUT_MS,
  )
})
