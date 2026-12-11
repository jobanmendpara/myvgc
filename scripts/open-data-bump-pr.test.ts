// Tests .github/scripts/open-data-bump-pr.sh (DEV-481) through its command line: real `git`, with a
// bare repository standing in for GitHub's, and a stub `gh` first on PATH. Each case checks what
// was pushed to the bump's branch and what was asked of `gh`. Run with `pnpm test:scripts`.
import { execFile, execFileSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'open-data-bump-pr.sh')
const BRANCH = 'data-bump/showdown'
const DATA = 'packages/core/data/showdown'
const BOT = '123+myvgc-data-bump[bot]@users.noreply.github.com'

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
  'pr edit' | 'pr merge' | 'pr close') ;;
  *) echo "unexpected: gh $*" >&2; exit 64 ;;
esac
`

const OURS = { number: 800, isCrossRepository: false }
const QUEUED = JSON.stringify({ isDraft: false, autoMergeRequest: { mergeMethod: 'MERGE' } })

/** A file's path from the data folder, for one outside it. */
const OUTSIDE_DATA = '../../../../README.md'

const PINNED = { 'commits.json': 'at a', 'championsregmb.json': 'data 1', 'mods.json': 'mods 1' }

let root: string
let worlds = 0

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'open-data-bump-pr-'))
  writeFileSync(join(root, 'gh'), GH_STUB)
  chmodSync(join(root, 'gh'), 0o755)
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

/** GitHub's repository with the data pinned on `main`, and the workflow's checkout of it. */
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

  const write = (cwd: string, files: Record<string, string>) => {
    mkdirSync(join(cwd, DATA), { recursive: true })
    for (const [file, text] of Object.entries(files)) {
      writeFileSync(join(cwd, DATA, file), `${text}\n`)
    }
  }
  /** A person's commit of `files` to `branch`, pushed. */
  function push(branch: string, files: Record<string, string>, from = `origin/${branch}`) {
    git(person, 'fetch', '--quiet', 'origin')
    git(person, 'checkout', '--quiet', '--force', '--detach', from)
    write(person, files)
    git(person, 'add', '--all')
    git(person, 'commit', '--quiet', '-m', 'By a person')
    git(person, 'push', '--quiet', '--force', 'origin', `HEAD:refs/heads/${branch}`)
  }

  write(person, { ...PINNED, LICENSE: 'MIT' })
  git(person, 'add', '--all')
  git(person, 'commit', '--quiet', '-m', 'Pinned')
  git(person, 'push', '--quiet', 'origin', 'HEAD:main')
  git(folder, 'clone', '--quiet', origin, checkout)
  identify(checkout)

  let runs = 0
  /** Runs the script with a bump that extracted `files`. */
  function open(files: Record<string, string>, env: Record<string, string> = {}) {
    const bump = join(folder, `bump-${runs}`)
    const calls = join(folder, `calls-${runs++}`)
    mkdirSync(join(bump, 'data'), { recursive: true })
    for (const [file, text] of Object.entries({ ...PINNED, LICENSE: 'MIT', ...files })) {
      writeFileSync(join(bump, 'data', file), `${text}\n`)
    }
    writeFileSync(join(bump, 'title.txt'), 'Data bump: Showdown 22222222\n')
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
  const file = (branch: string, name: string) => git(origin, 'show', `${branch}:${DATA}/${name}`)

  return { origin, git, open, push, head, file }
}

const called = (gh: string[][], command: string) =>
  gh.filter((args) => `${args[0]} ${args[1]}` === command)

/** A bump that brings new data. */
const NEWER = { 'commits.json': 'at b', 'championsregmb.json': 'data 2' }

// Each case starts git some dozens of times, beside the others.
describe.concurrent('open-data-bump-pr.sh', { timeout: 30_000 }, () => {
  test('pushes the new data to the bump’s branch, opens a PR and queues auto-merge', async () => {
    const repo = world()
    const result = await repo.open(NEWER)
    expect(result.code).toBe(0)
    expect(repo.file(BRANCH, 'championsregmb.json')).toBe('data 2')
    expect(repo.file(BRANCH, 'commits.json')).toBe('at b')
    expect(repo.git(repo.origin, 'log', '--format=%ce %s', `main..${BRANCH}`)).toBe(
      `${BOT} Data bump: Showdown 22222222`,
    )
    const [create] = called(result.gh, 'pr create')
    expect(create).toEqual(
      expect.arrayContaining(['--base', 'main', '--head', BRANCH, 'Data bump: Showdown 22222222']),
    )
    expect(called(result.gh, 'pr merge')).toEqual([
      ['pr', 'merge', '900', '--repo', 'jobanmendpara/myvgc', '--auto', '--merge'],
    ])
    expect(result.stdout).toContain('/pull/900')
  })

  test('does nothing when only the commit changed, not the data', async () => {
    const repo = world()
    const result = await repo.open({ 'commits.json': 'at b', LICENSE: 'MIT, a year later' })
    expect(result.code).toBe(0)
    expect(repo.head(BRANCH)).toBeUndefined()
    expect(called(result.gh, 'pr create')).toEqual([])
    expect(called(result.gh, 'pr merge')).toEqual([])
    expect(result.stdout).toContain('Nothing new')
  })

  test('does nothing when only the commit and its date changed', async () => {
    const repo = world()
    const result = await repo.open({
      'commits.json': 'at b',
      'commit-dates.json': '2026-12-11T00:00:00Z',
    })
    expect(result.code).toBe(0)
    expect(repo.head(BRANCH)).toBeUndefined()
    expect(called(result.gh, 'pr create')).toEqual([])
    expect(result.stdout).toContain('Nothing new')
  })

  test('counts a new Champions mod as new data', async () => {
    const repo = world()
    await repo.open({ 'commits.json': 'at b', 'mods.json': 'mods 2' })
    expect(repo.file(BRANCH, 'mods.json')).toBe('mods 2')
  })

  // A commit on top, never a rebuild: GitHub refuses an App without the `workflows` permission when
  // a push moves a branch past a change to a workflow on `main`.
  test('updates the open PR, rather than opening a second, with a commit on its branch', async () => {
    const repo = world()
    await repo.open(NEWER)
    const first = repo.head(BRANCH)
    repo.push('main', { [OUTSIDE_DATA]: 'a later merge' })
    const result = await repo.open(
      { 'commits.json': 'at c', 'championsregmb.json': 'data 3' },
      { PRS: JSON.stringify([OURS]), VIEW: QUEUED },
    )
    expect(result.code).toBe(0)
    expect(repo.file(BRANCH, 'championsregmb.json')).toBe('data 3')
    expect(repo.git(repo.origin, 'rev-parse', `${BRANCH}^`)).toBe(first)
    expect(called(result.gh, 'pr create')).toEqual([])
    expect(called(result.gh, 'pr edit')[0]).toEqual(
      expect.arrayContaining(['800', '--title', 'Data bump: Showdown 22222222']),
    )
    expect(called(result.gh, 'pr merge')).toEqual([])
  })

  test('starts a new PR when the data on main has moved under the open one', async () => {
    const repo = world()
    await repo.open(NEWER)
    repo.push('main', { 'commits.json': 'at m', 'championsregmb.json': 'data by hand' })
    const result = await repo.open(
      { 'commits.json': 'at c', 'championsregmb.json': 'data 3' },
      { PRS: JSON.stringify([OURS]) },
    )
    expect(result.code).toBe(0)
    expect(called(result.gh, 'pr close')[0]).toEqual(expect.arrayContaining(['800']))
    expect(called(result.gh, 'pr create')).toHaveLength(1)
    expect(repo.git(repo.origin, 'rev-parse', `${BRANCH}^`)).toBe(repo.head('main'))
    expect(repo.file(BRANCH, 'championsregmb.json')).toBe('data 3')
  })

  test('leaves the open PR’s branch alone when its data is already this', async () => {
    const repo = world()
    await repo.open(NEWER)
    const before = repo.head(BRANCH)
    const result = await repo.open(
      { ...NEWER, 'commits.json': 'at c' },
      { PRS: JSON.stringify([OURS]), VIEW: QUEUED },
    )
    expect(result.code).toBe(0)
    expect(repo.head(BRANCH)).toBe(before)
    expect(called(result.gh, 'pr edit')).toEqual([])
    expect(called(result.gh, 'pr merge')).toEqual([])
  })

  test('closes the open PR, unmerged, when the data is back to what main has', async () => {
    const repo = world()
    await repo.open(NEWER)
    const result = await repo.open({ 'commits.json': 'at c' }, { PRS: JSON.stringify([OURS]) })
    expect(result.code).toBe(0)
    expect(called(result.gh, 'pr close')[0]).toEqual(expect.arrayContaining(['800']))
    expect(called(result.gh, 'pr merge')).toEqual([])
    expect(called(result.gh, 'pr create')).toEqual([])
    expect(repo.head(BRANCH)).toBeUndefined()
  })

  test.each([
    ['queues auto-merge again on an open PR that lost it', {}, 1],
    ['leaves a draft PR unqueued', { VIEW: '{"isDraft":true,"autoMergeRequest":null}' }, 0],
  ])('%s', async (_what, env, merges) => {
    const repo = world()
    await repo.open(NEWER)
    const result = await repo.open(NEWER, { PRS: JSON.stringify([OURS]), ...env })
    expect(result.code).toBe(0)
    expect(called(result.gh, 'pr merge')).toHaveLength(merges)
  })

  test('leaves a PR a person has pushed to as it is', async () => {
    const repo = world()
    await repo.open(NEWER)
    repo.push(BRANCH, { 'fix.txt': 'a correction removed' })
    const before = repo.head(BRANCH)
    const result = await repo.open(
      { 'commits.json': 'at c', 'championsregmb.json': 'data 3' },
      { PRS: JSON.stringify([OURS]) },
    )
    expect(result.code).toBe(0)
    expect(repo.head(BRANCH)).toBe(before)
    expect(result.gh.filter((args) => args[0] === 'pr' && args[1] !== 'list')).toEqual([])
    expect(result.stdout).toContain('::notice')
  })

  test('replaces a branch left behind by a closed PR', async () => {
    const repo = world()
    repo.push(BRANCH, { 'championsregmb.json': 'stale' }, 'origin/main')
    const result = await repo.open(NEWER)
    expect(result.code).toBe(0)
    expect(repo.file(BRANCH, 'championsregmb.json')).toBe('data 2')
    expect(called(result.gh, 'pr create')).toHaveLength(1)
  })

  test('never touches a fork’s PR from a branch of the same name', async () => {
    const repo = world()
    const result = await repo.open(NEWER, {
      PRS: JSON.stringify([{ number: 666, isCrossRepository: true }]),
    })
    expect(result.code).toBe(0)
    expect(called(result.gh, 'pr create')).toHaveLength(1)
    expect(result.gh.filter((args) => args.includes('666'))).toEqual([])
  })

  test.each(['pr list', 'pr create', 'pr merge'])('fails when `gh %s` fails', async (command) => {
    const repo = world()
    const result = await repo.open(NEWER, { GH_FAIL: command })
    expect(result.code).not.toBe(0)
    expect(result.stderr).toContain('Forbidden')
  })
})
