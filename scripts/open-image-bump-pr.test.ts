// Tests .github/scripts/open-image-bump-pr.sh (DEV-483) through its command line: real `git`, with
// a bare repository standing in for GitHub's, and a stub `gh` first on PATH. Each case checks what
// was pushed to the bump's branch and what was asked of `gh`. Run with `pnpm test:scripts`.
import { execFile, execFileSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'open-image-bump-pr.sh')
const BRANCH = 'image-bump/pokeapi'
const TITLE = 'Image bump: 1 Sprite from PokeAPI/sprites@abcdef1'
const BOT = '123+myvgc-data-bump[bot]@users.noreply.github.com'
const SPRITE = 'apps/web/public/sprites/heatran.webp'

// Logs each call to GH_CALLS as a JSON array of its arguments. `pr list` prints PRS (JSON, before
// any filtering) and `pr view` prints VIEW. GH_FAIL names a command, such as "pr create", that fails.
const GH_STUB = `#!/usr/bin/env bash
jq -cn '$ARGS.positional' --args -- "$@" >>"$GH_CALLS"
if [[ "$1 $2" == "\${GH_FAIL:-}" ]]; then echo 'GraphQL: Forbidden' >&2; exit 1; fi
case "$1 $2" in
  'api /users/myvgc-data-bump[bot]') echo 123 ;;
  'pr list') echo "\${PRS:-[]}" ;;
  'pr view') echo "\${VIEW:-{\\"isDraft\\":false,\\"autoMergeRequest\\":null\\}}" ;;
  'pr create') echo 'https://github.com/jobanmendpara/myvgc/pull/900' ;;
  'pr merge') ;;
  *) echo "unexpected: gh $*" >&2; exit 64 ;;
esac
`

const OURS = { number: 800, isCrossRepository: false }
const QUEUED = JSON.stringify({ isDraft: false, autoMergeRequest: { mergeMethod: 'MERGE' } })

let root: string
let worlds = 0

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'open-image-bump-pr-'))
  writeFileSync(join(root, 'gh'), GH_STUB)
  chmodSync(join(root, 'gh'), 0o755)
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

/** GitHub's repository with one Sprite on `main`, and the workflow's checkout of it. */
function world() {
  const folder = join(root, `world-${worlds++}`)
  const origin = join(folder, 'origin.git')
  const checkout = join(folder, 'checkout')
  const person = join(folder, 'person')
  mkdirSync(folder)
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim()
  const identify = (cwd: string) => {
    git(cwd, 'config', 'user.name', 'A person')
    git(cwd, 'config', 'user.email', 'person@example.com')
    git(cwd, 'config', 'commit.gpgsign', 'false')
  }
  git(folder, 'init', '--quiet', '--bare', '--initial-branch=main', origin)
  git(folder, 'clone', '--quiet', origin, person)
  identify(person)
  mkdirSync(join(person, 'apps/web/public/sprites'), { recursive: true })
  writeFileSync(join(person, 'apps/web/public/sprites/absol.webp'), 'absol\n')
  git(person, 'add', '--all')
  git(person, 'commit', '--quiet', '-m', 'Start')
  git(person, 'push', '--quiet', 'origin', 'HEAD:main')
  git(folder, 'clone', '--quiet', origin, checkout)
  identify(checkout)

  let runs = 0
  /** Runs the script with a bump that produced `files`. */
  function open(files: Record<string, string>, env: Record<string, string> = {}) {
    const bump = join(folder, `bump-${runs}`)
    const calls = join(folder, `calls-${runs++}`)
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(bump, 'files', path)), { recursive: true })
      writeFileSync(join(bump, 'files', path), text)
    }
    mkdirSync(bump, { recursive: true })
    writeFileSync(join(bump, 'title.txt'), `${TITLE}\n`)
    writeFileSync(join(bump, 'body.md'), 'What changed.\n')
    writeFileSync(calls, '')
    return new Promise<{ code: number; stdout: string; stderr: string; gh: string[][] }>(
      (resolve) => {
        execFile(
          script,
          {
            cwd: checkout,
            env: {
              ...process.env,
              PATH: `${root}:${process.env.PATH}`,
              GH_CALLS: calls,
              REPO: 'jobanmendpara/myvgc',
              APP_SLUG: 'myvgc-data-bump',
              BUMP: bump,
              ...env,
            },
          },
          (error, stdout, stderr) => {
            const gh = readFileSync(calls, 'utf8')
              .split('\n')
              .filter(Boolean)
              .map((line) => JSON.parse(line) as string[])
            resolve({ code: error ? Number(error.code) : 0, stdout, stderr, gh })
          },
        )
      },
    )
  }

  const head = (branch: string) => {
    try {
      return git(origin, 'rev-parse', '--verify', `refs/heads/${branch}`)
    } catch {
      return undefined
    }
  }
  const file = (branch: string, path: string) => git(origin, 'show', `${branch}:${path}`)

  return { origin, git, open, head, file }
}

const called = (gh: string[][], command: string) =>
  gh.filter((args) => `${args[0]} ${args[1]}` === command)

// Each case starts git some dozens of times, beside the others.
describe.concurrent('open-image-bump-pr.sh', { timeout: 30_000 }, () => {
  test('pushes the new pictures on top of main, opens a PR and queues auto-merge', async () => {
    const repo = world()
    const result = await repo.open({ [SPRITE]: 'heatran\n' })
    expect(result.code).toBe(0)
    expect(repo.file(BRANCH, SPRITE)).toBe('heatran')
    expect(repo.file(BRANCH, 'apps/web/public/sprites/absol.webp')).toBe('absol')
    expect(repo.git(repo.origin, 'log', '--format=%ce %s', `main..${BRANCH}`)).toBe(
      `${BOT} ${TITLE}`,
    )
    expect(called(result.gh, 'pr create')[0]).toEqual(
      expect.arrayContaining(['--base', 'main', '--head', BRANCH, '--title', TITLE]),
    )
    expect(called(result.gh, 'pr merge')).toEqual([
      ['pr', 'merge', '900', '--repo', 'jobanmendpara/myvgc', '--auto', '--merge'],
    ])
    expect(result.stdout).toContain('/pull/900')
  })

  test('does nothing when main has these pictures already', async () => {
    const repo = world()
    const result = await repo.open({ 'apps/web/public/sprites/absol.webp': 'absol\n' })
    expect(result.code).toBe(0)
    expect(repo.head(BRANCH)).toBeUndefined()
    expect(called(result.gh, 'pr create')).toEqual([])
    expect(result.stdout).toContain('Nothing new')
  })

  test('opens no second PR while one is open, and leaves its branch alone', async () => {
    const repo = world()
    await repo.open({ [SPRITE]: 'heatran\n' })
    const before = repo.head(BRANCH)
    const result = await repo.open(
      { [SPRITE]: 'heatran\n', 'apps/web/public/sprites/seviper.webp': 'seviper\n' },
      { PRS: JSON.stringify([OURS]), VIEW: QUEUED },
    )
    expect(result.code).toBe(0)
    expect(repo.head(BRANCH)).toBe(before)
    expect(called(result.gh, 'pr create')).toEqual([])
    expect(called(result.gh, 'pr merge')).toEqual([])
  })

  test.each([
    ['queues auto-merge again on an open PR that lost it', {}, 1],
    ['leaves a draft PR unqueued', { VIEW: '{"isDraft":true,"autoMergeRequest":null}' }, 0],
  ])('%s', async (_what, env, merges) => {
    const repo = world()
    const result = await repo.open(
      { [SPRITE]: 'heatran\n' },
      { PRS: JSON.stringify([OURS]), ...env },
    )
    expect(result.code).toBe(0)
    expect(called(result.gh, 'pr merge')).toHaveLength(merges)
  })

  test('replaces a branch left behind by a closed PR', async () => {
    const repo = world()
    await repo.open({ [SPRITE]: 'stale\n' })
    const result = await repo.open({ [SPRITE]: 'heatran\n' })
    expect(result.code).toBe(0)
    expect(repo.file(BRANCH, SPRITE)).toBe('heatran')
    expect(repo.git(repo.origin, 'rev-parse', `${BRANCH}^`)).toBe(repo.head('main'))
    expect(called(result.gh, 'pr create')).toHaveLength(1)
  })

  test('never touches a fork’s PR from a branch of the same name', async () => {
    const repo = world()
    const result = await repo.open(
      { [SPRITE]: 'heatran\n' },
      { PRS: JSON.stringify([{ number: 666, isCrossRepository: true }]) },
    )
    expect(result.code).toBe(0)
    expect(called(result.gh, 'pr create')).toHaveLength(1)
    expect(result.gh.filter((args) => args.includes('666'))).toEqual([])
  })

  test.each(['pr list', 'pr create', 'pr merge'])('fails when `gh %s` fails', async (command) => {
    const repo = world()
    const result = await repo.open({ [SPRITE]: 'heatran\n' }, { GH_FAIL: command })
    expect(result.code).not.toBe(0)
    expect(result.stderr).toContain('Forbidden')
  })
})
