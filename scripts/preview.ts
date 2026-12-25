// `pnpm preview`: runs the app from this checkout (any worktree) so an agent can look at its own UI
// changes (DEV-184). The API runs on a throwaway in-process database (apps/api/scripts/
// preview-server.ts) and the web app under `nuxt dev`, on free ports from PORT_RANGE. It never reads
// .env, never touches the dev database and never uses ports 3000 or 3001 (see
// docs/wiki/up-local-shares-dev-db.md).
//
//   pnpm preview          start in the background with a seeded User, print the address and the
//                         seeded pages (apps/api/scripts/preview-seed.ts)
//                         MYVGC_RELEASE_VERSION=0.3.8 pnpm preview gives it that Release version (no
//                         `v`); without it the app is an unreleased build. A preview already running
//                         is returned as it is, so `pnpm preview:stop` first to change the version.
//   pnpm preview --built  build this checkout's image and run it instead (preview-built.ts)
//   pnpm preview status   print the address of whatever is running
//   pnpm preview:stop     stop it all; the databases go with it
//
// What's running is kept in .preview/state.json, which `pnpm screenshots` reads. Logs are in
// .preview/api.log and .preview/web.log. Tested by scripts/preview.test.ts (`pnpm test:scripts`).
import { type ChildProcess, spawn } from 'node:child_process'
import { mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { releaseVersionFromEnv } from '../apps/api/scripts/release-version.ts'
import { ACCOUNTS, PAGE_SETTINGS } from '../e2e/scripts/screenshot-args.ts'

/** Ports the preview may use: never 3000 or 3001, which `pnpm dev` and `pnpm up:local` use. */
export const PORT_RANGE = { from: 3100, to: 3999 } as const
const READY_TIMEOUT_MS = 180_000

export const ROOT = fileURLToPath(new URL('..', import.meta.url))

export interface PreviewState {
  url: string
  apiPort: number
  webPort: number
  /** Process group leaders, one per server. */
  pids: number[]
  /** The seeded User, an Admin, whom `pnpm screenshots` logs in as. */
  email: string
  password: string
  /** Every seeded account: the seeded User, the Superadmin and a plain User. */
  logins?: { label: string; login: string; password: string }[]
  /**
   * The Release version the preview reports, from MYVGC_RELEASE_VERSION when it started (#875):
   * null for an unreleased build. Missing in a state file from before #875.
   */
  releaseVersion?: string | null
  /** The seeded Team's page, which shows Sprites: what `pnpm screenshots` shoots by default. */
  teamPath: string
  /** Every seeded page, as apps/api/scripts/preview-seed.ts lists them. */
  pages: { label: string; path: string }[]
}

export const previewDir = (root = ROOT) => join(root, '.preview')
const statePath = (root: string) => join(previewDir(root), 'state.json')

/** Whether nothing listens on `port`, on IPv4 or IPv6 localhost. */
export async function isFree(port: number): Promise<boolean> {
  for (const host of ['127.0.0.1', '::1']) {
    const free = await new Promise<boolean>((resolve) => {
      const server = createServer()
      server.once('error', (error: NodeJS.ErrnoException) =>
        // No IPv6 on this machine counts as free there.
        resolve(error.code === 'EADDRNOTAVAIL' || error.code === 'EAFNOSUPPORT'),
      )
      server.listen({ port, host, exclusive: true }, () => server.close(() => resolve(true)))
    })
    if (!free) return false
  }
  return true
}

/**
 * `count` distinct free ports from PORT_RANGE, starting at a random one so two worktrees starting
 * at once are unlikely to race for the same port.
 */
export async function pickPorts(
  count: number,
  free: (port: number) => Promise<boolean> = isFree,
  start = PORT_RANGE.from + Math.floor(Math.random() * (PORT_RANGE.to - PORT_RANGE.from + 1)),
): Promise<number[]> {
  const size = PORT_RANGE.to - PORT_RANGE.from + 1
  const picked: number[] = []
  for (let i = 0; i < size && picked.length < count; i++) {
    const port = PORT_RANGE.from + ((start - PORT_RANGE.from + i) % size)
    if (await free(port)) picked.push(port)
  }
  if (picked.length < count) throw new Error(`No ${count} free ports between 3100 and 3999.`)
  return picked
}

export function readState(root = ROOT): PreviewState | undefined {
  try {
    return JSON.parse(readFileSync(statePath(root), 'utf8')) as PreviewState
  } catch {
    return undefined
  }
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** The running preview, or undefined. Clears a state file whose servers have gone. */
export function runningPreview(root = ROOT): PreviewState | undefined {
  const state = readState(root)
  if (!state) return undefined
  if (state.pids.some(alive)) return state
  rmSync(statePath(root), { force: true })
  return undefined
}

/** Stops each process group, waiting up to 10 seconds before killing it. */
async function stopGroups(pids: number[]) {
  const signal = (pid: number, name: NodeJS.Signals) => {
    try {
      process.kill(-pid, name)
    } catch {
      // Already gone.
    }
  }
  pids.forEach((pid) => signal(pid, 'SIGTERM'))
  for (let waited = 0; waited < 10_000 && pids.some(alive); waited += 200) {
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  pids.filter(alive).forEach((pid) => signal(pid, 'SIGKILL'))
}

export async function stop(root = ROOT): Promise<string> {
  const state = readState(root)
  if (!state) return 'No preview is running.'
  await stopGroups(state.pids)
  rmSync(statePath(root), { force: true })
  return `Stopped the preview at ${state.url}.`
}

function startServer(command: string[], cwd: string, env: NodeJS.ProcessEnv, log: string) {
  const out = openSync(log, 'w')
  // Its own process group, so stopping it also stops pnpm's children (tsx, nuxt, vite).
  const child: ChildProcess = spawn(command[0]!, command.slice(1), {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ['ignore', out, out],
  })
  child.unref()
  return child.pid!
}

async function waitFor(url: string, deadline: number, log: string) {
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`${url} didn't answer within ${READY_TIMEOUT_MS / 1000} s; see ${log}.`)
}

/** What preview-server.ts seeded, which it writes to SEED_FILE before it listens. */
function readSeed(seedFile: string): Pick<PreviewState, 'email' | 'password' | 'logins' | 'pages'> {
  return JSON.parse(readFileSync(seedFile, 'utf8')) as Pick<
    PreviewState,
    'email' | 'password' | 'logins' | 'pages'
  >
}

/**
 * Starts the preview, with the Release version from MYVGC_RELEASE_VERSION in this process's
 * environment. A preview that is already running is returned as it is, so stop it first to change
 * the version.
 */
export async function start(root = ROOT): Promise<PreviewState> {
  const running = runningPreview(root)
  if (running) return running

  mkdirSync(previewDir(root), { recursive: true })
  const [apiPort, webPort] = (await pickPorts(2)) as [number, number]
  const url = `http://localhost:${webPort}`
  const apiLog = join(previewDir(root), 'api.log')
  const webLog = join(previewDir(root), 'web.log')
  const seedFile = join(previewDir(root), 'seed.json')
  rmSync(seedFile, { force: true })

  const pids = [
    startServer(
      ['pnpm', '--filter', '@myvgc/api', 'exec', 'tsx', 'scripts/preview-server.ts'],
      root,
      { PORT: String(apiPort), APP_URL: url, SEED_FILE: seedFile },
      apiLog,
    ),
    startServer(
      ['pnpm', '--filter', '@myvgc/web', 'exec', 'nuxt', 'dev', '--port', String(webPort)],
      root,
      // The web app's dev proxy sends /api here (apps/web/nuxt.config.ts).
      { API_PORT: String(apiPort), PORT: String(webPort) },
      webLog,
    ),
  ]
  // Written now, so `pnpm preview:stop` can clean up even if starting fails.
  const partial: PreviewState = {
    url,
    apiPort,
    webPort,
    pids,
    email: '',
    password: '',
    releaseVersion: releaseVersionFromEnv(),
    teamPath: '',
    pages: [],
  }
  writeFileSync(statePath(root), JSON.stringify(partial, null, 2))

  try {
    const deadline = Date.now() + READY_TIMEOUT_MS
    await waitFor(`http://localhost:${apiPort}/api/health`, deadline, apiLog)
    await waitFor(url, deadline, webLog)
    const seed = readSeed(seedFile)
    const state: PreviewState = { ...partial, ...seed, teamPath: seed.pages[0]?.path ?? '' }
    writeFileSync(statePath(root), JSON.stringify(state, null, 2))
    return state
  } catch (error) {
    await stop(root)
    throw error
  }
}

const HINT_PREFIX = 'Screenshots: '
const HINT_INDENT = ' '.repeat(HINT_PREFIX.length)
const HINT_WIDTH = 100

/**
 * `pnpm screenshots`'s page settings, then `--dark --2x` and whom to sign in as (MYVGC-710), wrapped
 * under the hint's first line. Built from PAGE_SETTINGS, so a new page setting shows up here too
 * (DEV-419).
 */
function screenshotOptionLines() {
  const options = [
    ...Object.entries(PAGE_SETTINGS).map(([flag, { values }]) => `--${flag} <${values.join('|')}>`),
    '--dark --2x',
    `--logged-out --as <${ACCOUNTS.join('|')}>`,
  ]
  const lines: string[] = []
  for (const option of options) {
    const last = lines.at(-1)
    if (last !== undefined && `${last} ${option}`.length <= HINT_WIDTH) {
      lines[lines.length - 1] = `${last} ${option}`
    } else lines.push(HINT_INDENT + option)
  }
  return lines
}

export function summary(state: PreviewState) {
  return [
    `Preview running at ${state.url} (API on ${state.apiPort}), with a throwaway database.`,
    // Not shown for a state file from before #875, which has no such field.
    ...(state.releaseVersion === undefined
      ? []
      : [
          state.releaseVersion
            ? `Release version ${state.releaseVersion} (MYVGC_RELEASE_VERSION on the start command).`
            : 'Unreleased build (no MYVGC_RELEASE_VERSION on the start command).',
          'To change it: pnpm preview:stop, then MYVGC_RELEASE_VERSION=0.3.8 pnpm preview',
        ]),
    ...(state.logins?.length
      ? [
          'Logins:',
          ...state.logins.map(({ label, login, password }) => `  ${login} / ${password}  ${label}`),
          'Seeded pages:',
        ]
      : [`Log in as ${state.email} / ${state.password}. Seeded pages:`]),
    ...(state.pages ?? []).map(({ label, path }) => `  ${path}  ${label}`),
    `${HINT_PREFIX}pnpm screenshots [options for every path] [path [its options]]...`,
    ...screenshotOptionLines(),
    `${HINT_INDENT}[--within <region>] [--nth <n>] --click <text>   (--help for more)`,
    `${HINT_INDENT}--hover <text> (desktop only), --phone-click <text>, --desktop-click <text>`,
    `${HINT_INDENT}--open-build <n>: open the Pokémon build in slot n of the Team builder`,
    'Stop: pnpm preview:stop',
  ].join('\n')
}

async function main(command = 'start') {
  // Imported here because preview-built.ts imports this file.
  const built = await import('./preview-built.ts')
  if (command === 'start') {
    process.on('SIGINT', () => void stop().then(() => process.exit(130)))
    console.log(summary(await start()))
  } else if (command === '--built') {
    // Ctrl-C reaches docker too. Staying alive lets startBuilt clean up after it, once.
    process.on('SIGINT', () => {})
    console.log('Building the image; a first build takes a few minutes. Log: .preview/built.log')
    console.log(built.builtSummary(await built.startBuilt()))
  } else if (command === 'stop') {
    const stopped = [readState() && (await stop()), await built.stopBuilt()].filter(Boolean)
    console.log(stopped.join('\n') || 'No preview is running.')
  } else if (command === 'status') {
    const state = runningPreview()
    const builtState = built.readBuiltState()
    const running = [
      state && summary(state),
      builtState && (await built.builtStatus(builtState)),
    ].filter(Boolean)
    console.log(running.join('\n\n') || 'No preview is running.')
  } else {
    console.error('Usage: pnpm preview [start|--built|status|stop]')
    process.exit(64)
  }
}

if (import.meta.main) {
  main(process.argv[2]).catch((error: Error) => {
    console.error(error.message)
    process.exit(1)
  })
}
