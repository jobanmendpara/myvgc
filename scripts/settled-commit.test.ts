// Tests packages/core/scripts/settled-commit.ts, which applies ADR 41's settle rule (DEV-481),
// through its command line: a made-up Showdown repository with commits dated hours ago, and a stub
// `gh` first on PATH that answers for each commit's check runs. Run with `pnpm test:scripts`.
import { execFile, execFileSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', 'packages', 'core', 'scripts', 'settled-commit.ts')
const FROZEN = 'a78551b070769eb22e5261bb220d21153bf5788c'

// Answers `gh api repos/smogon/pokemon-showdown/commits/<sha>/check-runs…` from CHECKS/<sha>.json,
// with no check runs where there is no file. GH_FAIL makes every call fail.
const GH_STUB = `#!/usr/bin/env bash
if [[ -n \${GH_FAIL:-} ]]; then echo 'gh: Bad credentials (HTTP 401)' >&2; exit 1; fi
[[ $1 == api && $2 == repos/smogon/pokemon-showdown/commits/*/check-runs* ]] || exit 64
sha=\${2#repos/smogon/pokemon-showdown/commits/}
file=$CHECKS/\${sha%%/*}.json
if [[ -f $file ]]; then cat "$file"; else echo '{"check_runs":[]}'; fi
`

let root: string
let repositories = 0

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'settled-commit-'))
  writeFileSync(join(root, 'gh'), GH_STUB)
  chmodSync(join(root, 'gh'), 0o755)
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

interface CheckRun {
  name: string
  status: string
  conclusion: string | null
  app: { slug: string }
}

const run = (conclusion: string | null, name = 'build (22.x)', app = 'github-actions') => ({
  name,
  status: conclusion ? 'completed' : 'in_progress',
  conclusion,
  app: { slug: app },
})

/** A made-up Showdown, whose `pinned` commit is the one MyVGC's data came from. */
function showdown() {
  const folder = join(root, `showdown-${repositories++}`)
  const checks = `${folder}-checks`
  mkdirSync(folder)
  mkdirSync(checks)
  const git = (args: string[], env: Record<string, string> = {}) =>
    execFileSync('git', ['-C', folder, ...args], {
      encoding: 'utf8',
      env: { ...process.env, ...env },
    }).trim()
  git(['init', '--quiet', '--initial-branch=master'])
  git(['config', 'user.name', 'Test'])
  git(['config', 'user.email', 'test@example.com'])
  git(['config', 'commit.gpgsign', 'false'])

  /** Commits a change to `path`, `hoursAgo`, with these check runs (a passed build by default). */
  function commit(hoursAgo: number, path: string, runs: CheckRun[] = [run('success')]) {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), `${Math.random()}\n`)
    git(['add', '--all'])
    const date = new Date(Date.now() - hoursAgo * 3_600_000).toISOString()
    git(['commit', '--quiet', '-m', path], { GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date })
    const sha = git(['rev-parse', 'HEAD'])
    writeFileSync(join(checks, `${sha}.json`), JSON.stringify({ check_runs: runs }))
    return sha
  }

  const pinned = commit(100, 'data/moves.ts')

  /** Runs the script against this repository, with MyVGC's data pinned at `at`. */
  function settled(at = pinned, env: Record<string, string> = {}) {
    const commits = `${folder}-commits.json`
    writeFileSync(commits, JSON.stringify({ championsregmc: FROZEN, championsregmb: at }))
    return new Promise<{ code: number; stdout: string; stderr: string }>((resolve) => {
      execFile(
        process.execPath,
        [script, '--repository', folder, '--commits', commits],
        { env: { ...process.env, PATH: `${root}:${process.env.PATH}`, CHECKS: checks, ...env } },
        (error, stdout, stderr) =>
          resolve({ code: error ? Number(error.code) : 0, stdout: stdout.trim(), stderr }),
      )
    })
  }

  return { commit, settled, git, pinned }
}

// Each case starts git many times, beside the others.
describe.concurrent('The settle rule (ADR 41)', { timeout: 30_000 }, () => {
  test('takes the newest commit with a passed build and 6 quiet hours after it', async () => {
    const repo = showdown()
    repo.commit(30, 'data/mods/champions/moves.ts')
    const newest = repo.commit(7, 'data/mods/champions/items.ts')
    expect(await repo.settled()).toMatchObject({ code: 0, stdout: newest })
  })

  test('waits until a data commit has been followed by 6 quiet hours', async () => {
    const repo = showdown()
    repo.commit(5, 'data/mods/champions/moves.ts')
    const result = await repo.settled()
    expect(result).toMatchObject({ code: 0, stdout: '' })
    expect(result.stderr).toContain('No commit after')
  })

  test('passes over a commit that a data commit followed within 6 hours', async () => {
    const repo = showdown()
    const settled = repo.commit(30, 'data/moves.ts')
    repo.commit(10, 'data/moves.ts')
    repo.commit(5, 'data/moves.ts')
    expect((await repo.settled()).stdout).toBe(settled)
  })

  test('takes a settled commit while a later one is still waiting', async () => {
    const repo = showdown()
    const settled = repo.commit(20, 'data/moves.ts')
    repo.commit(1, 'data/moves.ts')
    expect((await repo.settled()).stdout).toBe(settled)
  })

  test('doesn’t let commits outside the data break the quiet', async () => {
    const repo = showdown()
    repo.commit(9, 'data/moves.ts')
    const chat = repo.commit(7, 'server/chat.ts')
    repo.commit(1, 'server/chat.ts')
    expect((await repo.settled()).stdout).toBe(chat)
  })

  test.each([
    'data/mods/champions/scripts.ts',
    'data/mods/championsregmb/learnsets.ts',
    'data/pokedex.ts',
    'data/moves.ts',
    'data/items.ts',
    'data/abilities.ts',
    'data/learnsets.ts',
    'data/formats-data.ts',
    'data/text/moves.ts',
  ])('counts a commit to %s against the quiet', async (path) => {
    const repo = showdown()
    repo.commit(9, 'server/chat.ts')
    repo.commit(5, path)
    expect((await repo.settled()).stdout).toBe('')
  })

  test.each([
    'data/aliases.ts',
    'data/mods/gen8/moves.ts',
    'data/random-battles/champions/sets.json',
    'data/rulesets.ts',
  ])('doesn’t count a commit to %s', async (path) => {
    const repo = showdown()
    const first = repo.commit(9, 'server/chat.ts')
    repo.commit(5, path)
    expect((await repo.settled()).stdout).toBe(first)
  })

  test.each([
    ['failed', [run('failure')]],
    ['is still running', [run(null)]],
    ['never ran', []],
    ['only passed in part', [run('success'), run('failure', 'build (24.x)')]],
    ['is another app’s', [run('success', 'build (22.x)', 'some-bot')]],
    ['is another check', [run('success', 'lint')]],
  ])('passes over a commit whose build %s', async (_what, runs) => {
    const repo = showdown()
    const green = repo.commit(30, 'data/moves.ts')
    repo.commit(20, 'data/moves.ts', runs)
    expect((await repo.settled()).stdout).toBe(green)
  })

  test('skips the commit already pinned', async () => {
    const repo = showdown()
    const newest = repo.commit(20, 'data/moves.ts')
    expect(await repo.settled(newest)).toMatchObject({ code: 0, stdout: '' })
  })

  test('fails when the pinned commit isn’t in master’s history', async () => {
    const repo = showdown()
    repo.commit(20, 'data/moves.ts')
    const result = await repo.settled('0'.repeat(40))
    expect(result.code).not.toBe(0)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain('isn’t in the history')
  })

  test('fails when GitHub can’t say whether a build passed', async () => {
    const repo = showdown()
    repo.commit(20, 'data/moves.ts')
    const result = await repo.settled(repo.pinned, { GH_FAIL: '1' })
    expect(result.code).not.toBe(0)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain('Bad credentials')
  })
})
