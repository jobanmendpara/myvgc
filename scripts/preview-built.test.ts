// Tests scripts/preview-built.ts (`pnpm preview --built`, MYVGC-402) with a stand-in for `docker`,
// since building the image takes too long for here. The last test asks the real `docker compose` how
// it reads the three Compose files, and is skipped where there is none. Run with `pnpm test:scripts`.
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { PORT_RANGE, ROOT } from './preview'
import {
  builtStatus,
  builtSummary,
  readBuiltState,
  startBuilt,
  stopBuilt,
  type Docker,
} from './preview-built'

const roots: string[] = []
function checkout() {
  const root = mkdtempSync(join(tmpdir(), 'preview-built-'))
  roots.push(root)
  return root
}
afterEach(() => roots.splice(0).forEach((root) => rmSync(root, { recursive: true, force: true })))

/** A `docker` that records what it's asked to do, and fails the commands `failing` names. */
function fakeDocker(failing?: string) {
  const calls: { args: string[]; env: NodeJS.ProcessEnv }[] = []
  const docker: Docker = async (args, env) => {
    calls.push({ args, env })
    if (failing && args.includes(failing)) throw new Error(`docker ${failing} failed`)
  }
  return { calls, docker }
}

const projectOf = (args: string[]) => args[args.indexOf('-p') + 1]!

describe('pnpm preview --built', () => {
  test("builds this checkout's image and waits for it, on a free port, without .env", async () => {
    const root = checkout()
    const { calls, docker } = fakeDocker()
    const state = await startBuilt(root, docker)

    expect(state.port).toBeGreaterThanOrEqual(PORT_RANGE.from)
    expect(state.port).toBeLessThanOrEqual(PORT_RANGE.to)
    expect(state.url).toBe(`http://localhost:${state.port}`)

    const [up] = calls
    expect(up!.args.join(' ')).toContain('--env-file /dev/null')
    expect(up!.args).toEqual(expect.arrayContaining(['up', '--build', '--wait']))
    expect(up!.env).toMatchObject({ PORT: String(state.port), APP_URL: state.url })
    // The app refuses a shorter secret, and .env.example's placeholder.
    expect(up!.env.BETTER_AUTH_SECRET!.length).toBeGreaterThanOrEqual(32)
  })

  test('gives each worktree its own Compose project, never the dev one', async () => {
    const { calls, docker } = fakeDocker()
    await startBuilt(checkout(), docker)
    await startBuilt(checkout(), docker)
    const [first, second] = calls.map(({ args }) => projectOf(args))
    expect(first).toMatch(/^myvgc-preview-[0-9a-f]+$/)
    expect(second).not.toBe(first)
  })

  test('run again, rebuilds at the same address on the same database', async () => {
    const root = checkout()
    const { calls, docker } = fakeDocker()
    const first = await startBuilt(root, docker)
    const second = await startBuilt(root, docker)
    expect(second.url).toBe(first.url)
    // Postgres keeps the password its volume was made with.
    expect(calls[1]!.env.POSTGRES_PASSWORD).toBe(calls[0]!.env.POSTGRES_PASSWORD)
  })

  test('removes what it started when the build or start fails, and names the log', async () => {
    const root = checkout()
    const { calls, docker } = fakeDocker('up')
    await expect(startBuilt(root, docker)).rejects.toThrow(/\.preview\/built\.log/)
    expect(calls.some(({ args }) => args.includes('down') && args.includes('-v'))).toBe(true)
    expect(readBuiltState(root)).toBeUndefined()
  })

  test('keeps the database and address when a rebuild fails', async () => {
    const root = checkout()
    const first = await startBuilt(root, fakeDocker().docker)
    const { calls, docker } = fakeDocker('up')
    await expect(startBuilt(root, docker)).rejects.toThrow(/pnpm preview:stop/)
    expect(calls.some(({ args }) => args.includes('down'))).toBe(false)
    expect(readBuiltState(root)).toMatchObject({ url: first.url, dbPassword: first.dbPassword })
  })

  test('still says why it failed when the clean-up fails too', async () => {
    const docker: Docker = async (args) => {
      throw new Error(args.includes('up') ? 'the build broke' : 'no docker')
    }
    await expect(startBuilt(checkout(), docker)).rejects.toThrow(/the build broke.*built\.log/)
  })

  test('stop removes the containers, the volumes and the image', async () => {
    const root = checkout()
    const { calls, docker } = fakeDocker()
    const state = await startBuilt(root, docker)
    calls.length = 0

    expect(await stopBuilt(root, docker)).toBe(`Stopped the built preview at ${state.url}.`)
    expect(calls[0]!.args).toEqual(expect.arrayContaining(['down', '-v']))
    expect(projectOf(calls[0]!.args)).toBe(state.project)
    expect(calls[1]!.args).toEqual(['image', 'rm', `myvgc:${state.project}`])
    expect(readBuiltState(root)).toBeUndefined()
  })

  test('stop does nothing, without calling docker, when none was started', async () => {
    const { calls, docker } = fakeDocker()
    expect(await stopBuilt(checkout(), docker)).toBeUndefined()
    expect(calls).toEqual([])
  })

  test('stop keeps the state when Compose fails, so it can be run again', async () => {
    const root = checkout()
    await startBuilt(root, fakeDocker().docker)
    await expect(stopBuilt(root, fakeDocker('down').docker)).rejects.toThrow()
    expect(readBuiltState(root)).toBeDefined()
  })

  test('status says when the app no longer answers', async () => {
    const state = await startBuilt(checkout(), fakeDocker().docker)
    const down = () => Promise.reject(new Error('ECONNREFUSED'))
    expect(await builtStatus(state, down)).toContain("isn't answering")
    expect(await builtStatus(state, async () => new Response('ok'))).toBe(builtSummary(state))
  })

  test('prints the address, how to smoke test it and how to stop it', async () => {
    const state = await startBuilt(checkout(), fakeDocker().docker)
    const text = builtSummary(state)
    expect(text).toContain(state.url)
    expect(text).toContain(
      `BASE_URL=${state.url} SMOKE_SUPERADMIN_COMMAND='docker exec -i ${state.project}-app-1 node apps/api/dist/superadmin.js' pnpm smoke`,
    )
    expect(text).toContain('pnpm preview:stop')
  })
})

const hasCompose = spawnSync('docker', ['compose', 'version']).status === 0

test.runIf(hasCompose)("Compose reads none of the checkout's .env", async () => {
  const root = checkout()
  for (const file of ['compose.yaml', 'compose.build.yaml', 'compose.preview.yaml']) {
    copyFileSync(join(ROOT, file), join(root, file))
  }
  writeFileSync(join(root, '.env'), 'ANTHROPIC_API_KEY=from-dot-env\nPOSTGRES_DB=from-dot-env\n')
  const { calls, docker } = fakeDocker()
  const state = await startBuilt(root, docker)
  const { args, env } = calls[0]!

  const config = JSON.parse(
    execFileSync('docker', [...args.slice(0, args.indexOf('up')), 'config', '--format', 'json'], {
      env,
      encoding: 'utf8',
    }),
  )
  expect(JSON.stringify(config)).not.toContain('from-dot-env')
  expect(config.services.app.image).toBe(`myvgc:${state.project}`)
  expect(config.services.app.ports).toEqual([
    expect.objectContaining({ host_ip: '127.0.0.1', published: String(state.port) }),
  ])
  // Nothing comes back by itself after a reboot.
  expect(config.services.app.restart).toBe('no')
  expect(config.services.db.restart).toBe('no')
  expect(config.services.db.ports).toBeUndefined()
})
