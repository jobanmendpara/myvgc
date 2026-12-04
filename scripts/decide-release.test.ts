// Tests .github/scripts/decide-release.sh, which says whether a push to `main` releases by itself
// (ADR 34, ADR 41), through its command line against a real repository. Run with
// `pnpm test:scripts`.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'decide-release.sh')
const COMMITS = 'packages/core/data/showdown/commits.json'
const CORRECTIONS = 'packages/core/src/balance-corrections.ts'

let repo: string
let start: string

const git = (...args: string[]) =>
  execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim()

function commit(path: string, text: string) {
  mkdirSync(dirname(join(repo, path)), { recursive: true })
  writeFileSync(join(repo, path), text)
  git('add', '--all')
  git('commit', '--quiet', '-m', path)
  return git('rev-parse', 'HEAD')
}

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), 'decide-release-'))
  git('init', '--quiet')
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.com')
  git('config', 'commit.gpgsign', 'false')
  commit(COMMITS, '{"championsregmb":"a"}\n')
  start = commit(CORRECTIONS, 'export const BALANCE_CORRECTIONS = []\n')
})

afterAll(() => rmSync(repo, { recursive: true, force: true }))

/** The `release=` output for a push of one commit changing `path`. */
function decide(path: string, text: string, before?: string) {
  git('reset', '--quiet', '--hard', start)
  const after = commit(path, text)
  const output = join(repo, '.git', 'output')
  writeFileSync(output, '')
  execFileSync(script, {
    cwd: repo,
    stdio: 'pipe',
    env: { ...process.env, BEFORE: before ?? start, AFTER: after, GITHUB_OUTPUT: output },
  })
  return readFileSync(output, 'utf8').trim()
}

describe('decide-release.sh', () => {
  test('releases a Data bump: the pinned Showdown commit changed', () => {
    expect(decide(COMMITS, '{"championsregmb":"b"}\n')).toBe('release=true')
  })

  test('releases a Balance-corrections change', () => {
    expect(decide(CORRECTIONS, 'export const BALANCE_CORRECTIONS = [1]\n')).toBe('release=true')
  })

  test.each(['apps/web/public/sprites/heatran.webp', 'apps/web/public/item-icons/choiceband.webp'])(
    'releases an image bump: %s changed',
    (path) => {
      expect(decide(path, 'a picture\n')).toBe('release=true')
    },
  )

  test.each([
    'packages/core/package.json',
    'apps/web/public/type-icons/fire.webp',
    'packages/core/data/showdown/championsregmb.json',
    'README.md',
  ])('doesn’t release a push that changes only %s', (path) => {
    expect(decide(path, '{}\n')).toBe('release=false')
  })

  test('fails rather than releasing when it can’t read the commit before the push', () => {
    expect(() => decide('README.md', 'x\n', '0'.repeat(40))).toThrow()
  })
})
