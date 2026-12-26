// `pnpm preview --built` (MYVGC-402): builds this checkout's image and starts it with a throwaway
// Postgres, so an agent can run what `nuxt dev` can't, such as the service worker the offline smoke
// tests need. It uses compose.yaml as CI's smoke test does, with compose.preview.yaml on top, in a
// Compose project of the worktree's own, so it never reads .env or touches the dev database.
// `pnpm preview status` and `pnpm preview:stop` (scripts/preview.ts) cover it too.
//
// What's running is kept in .preview/built.json, and Docker's output in .preview/built.log.
import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { closeSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { releaseVersionFromEnv } from '../apps/api/scripts/release-version.ts'
import { ROOT, pickPorts, previewDir } from './preview.ts'

export interface BuiltState {
  url: string
  port: number
  /** The Compose project, which names the containers, the volume and the image. */
  project: string
  /** Kept so a rebuild can use the database volume it made, and sessions stay signed in. */
  dbPassword: string
  authSecret: string
  releaseVersion: string | null
}

/** Runs `docker` with these arguments and environment, adding its output to `log`. */
export type Docker = (args: string[], env: NodeJS.ProcessEnv, log: string) => Promise<void>

const COMPOSE_FILES = ['compose.yaml', 'compose.build.yaml', 'compose.preview.yaml']

const statePath = (root: string) => join(previewDir(root), 'built.json')
const logPath = (root: string) => join(previewDir(root), 'built.log')

/** One per checkout, and never `myvgc`, the project that holds the dev database. */
const projectName = (root: string) =>
  `myvgc-preview-${createHash('sha256').update(resolve(root)).digest('hex').slice(0, 8)}`

export const runDocker: Docker = (args, env, log) =>
  new Promise((done, fail) => {
    const out = openSync(log, 'a')
    const child = spawn('docker', args, { env, stdio: ['ignore', out, out] })
    closeSync(out)
    child.on('error', fail)
    child.on('exit', (code, signal) =>
      code === 0 ? done() : fail(new Error(`docker exited with ${signal ?? code}.`)),
    )
  })

export function readBuiltState(root = ROOT): BuiltState | undefined {
  try {
    return JSON.parse(readFileSync(statePath(root), 'utf8')) as BuiltState
  } catch {
    return undefined
  }
}

function composeArgs(root: string, state: BuiltState, command: string[]) {
  return [
    'compose',
    '-p',
    state.project,
    // Without this Compose fills the files' variables from the checkout's .env.
    '--env-file',
    '/dev/null',
    ...COMPOSE_FILES.flatMap((file) => ['-f', join(root, file)]),
    ...command,
  ]
}

/** Every variable the Compose files use, over whatever this shell has set. */
function composeEnv(state: BuiltState): NodeJS.ProcessEnv {
  return {
    ...process.env,
    POSTGRES_USER: 'myvgc',
    POSTGRES_PASSWORD: state.dbPassword,
    POSTGRES_DB: 'myvgc',
    BETTER_AUTH_SECRET: state.authSecret,
    APP_URL: state.url,
    PORT: String(state.port),
    ALLOW_SIGNUPS: 'true',
    PREVIEW_IMAGE: `myvgc:${state.project}`,
    MYVGC_RELEASE_VERSION: state.releaseVersion ?? '',
  }
}

async function newState(root: string): Promise<BuiltState> {
  const [port] = (await pickPorts(1)) as [number]
  return {
    url: `http://localhost:${port}`,
    port,
    project: projectName(root),
    dbPassword: randomBytes(24).toString('hex'),
    authSecret: randomBytes(32).toString('base64'),
    releaseVersion: null,
  }
}

/**
 * Builds the image and starts it, returning once it's healthy. Run again, it rebuilds and restarts
 * the app at the same address on the same database. A first start that fails leaves nothing
 * behind; a rebuild that fails keeps the database, and the old app too if the build didn't finish.
 */
export async function startBuilt(root = ROOT, docker: Docker = runDocker): Promise<BuiltState> {
  mkdirSync(previewDir(root), { recursive: true })
  const before = readBuiltState(root)
  const state = {
    ...(before ?? (await newState(root))),
    releaseVersion: releaseVersionFromEnv(),
  }
  // Written now, so `pnpm preview:stop` can clean up even if this is interrupted.
  writeFileSync(statePath(root), JSON.stringify(state, null, 2))
  writeFileSync(logPath(root), '')
  try {
    await docker(
      composeArgs(root, state, ['up', '-d', '--build', '--wait', '--wait-timeout', '120']),
      composeEnv(state),
      logPath(root),
    )
  } catch (error) {
    // The app's own log says why it wasn't healthy, and `down` takes it away.
    await docker(composeArgs(root, state, ['logs']), composeEnv(state), logPath(root)).catch(
      () => {},
    )
    const why = `${(error as Error).message} See ${logPath(root)}.`
    if (before) {
      throw new Error(`${why} Its database is kept; \`pnpm preview:stop\` removes it.`, {
        cause: error,
      })
    }
    // Should this fail too, the state file stays for `pnpm preview:stop`.
    await stopBuilt(root, docker).catch(() => {})
    throw new Error(why, { cause: error })
  }
  return state
}

/** Removes the containers, volumes and image. Undefined when none was started. */
export async function stopBuilt(
  root = ROOT,
  docker: Docker = runDocker,
): Promise<string | undefined> {
  const state = readBuiltState(root)
  if (!state) return undefined
  const env = composeEnv(state)
  await docker(composeArgs(root, state, ['down', '-v', '--remove-orphans']), env, logPath(root))
  // Not there if the build failed. Docker's build cache stays, so the next build is still quick.
  await docker(['image', 'rm', `myvgc:${state.project}`], env, logPath(root)).catch(() => {})
  rmSync(statePath(root), { force: true })
  return `Stopped the built preview at ${state.url}.`
}

/** The summary, or how to bring it back if the app no longer answers, say after a reboot. */
export async function builtStatus(state: BuiltState, get: typeof fetch = fetch) {
  const up = await get(`${state.url}/api/health`).then(
    (res) => res.ok,
    () => false,
  )
  if (up) return builtSummary(state)
  return [
    `The built app at ${state.url} isn't answering.`,
    'Start it again: pnpm preview --built',
    'Or remove it and its database: pnpm preview:stop',
  ].join('\n')
}

export function builtSummary(state: BuiltState) {
  return [
    `Built app running at ${state.url}, with a throwaway database.`,
    state.releaseVersion ? `Release version ${state.releaseVersion}.` : 'Unreleased build.',
    // The command lets the smoke test run its Admin steps as the Superadmin.
    `Smoke test it: BASE_URL=${state.url} SMOKE_SUPERADMIN_COMMAND='docker exec -i ${state.project}-app-1 node apps/api/dist/superadmin.js' pnpm smoke`,
    'Rebuild after a change: pnpm preview --built',
    'Stop and remove its database: pnpm preview:stop',
  ].join('\n')
}
