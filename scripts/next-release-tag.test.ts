// Tests .github/scripts/next-release-tag.sh, which tags a push to `main` with the next patch version
// (ADR 43), through its command line against real repositories: a clone with a bare repository
// as its origin, so the push is real too. Run with `pnpm test:scripts`.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'next-release-tag.sh')

let dir: string
let origin: string
let repo: string

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim()

/** A new commit on the clone's main, pushed to origin so a tag can follow it there. */
function commit(message: string) {
  git(repo, 'commit', '--quiet', '--allow-empty', '-m', message)
  return git(repo, 'rev-parse', 'HEAD')
}

/** Runs the script for a push of `after`, returning the `tag=` output or the failure. */
function run(after: string) {
  const output = join(dir, 'output')
  writeFileSync(output, '')
  try {
    const stdout = execFileSync(script, {
      cwd: repo,
      encoding: 'utf8',
      stdio: 'pipe',
      env: { ...process.env, AFTER: after, GITHUB_OUTPUT: output },
    })
    return { ok: true as const, output: readFileSync(output, 'utf8').trim(), stdout }
  } catch (error) {
    const { status, stdout } = error as { status: number; stdout: string }
    return { ok: false as const, status, stdout, output: readFileSync(output, 'utf8').trim() }
  }
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'next-release-tag-'))
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

beforeEach(() => {
  rmSync(join(dir, 'origin.git'), { recursive: true, force: true })
  rmSync(join(dir, 'clone'), { recursive: true, force: true })
  origin = join(dir, 'origin.git')
  repo = join(dir, 'clone')
  execFileSync('git', ['init', '--quiet', '--bare', origin])
  execFileSync('git', ['init', '--quiet', repo])
  git(repo, 'config', 'user.name', 'Test')
  git(repo, 'config', 'user.email', 'test@example.com')
  git(repo, 'config', 'commit.gpgsign', 'false')
  git(repo, 'config', 'tag.gpgsign', 'false')
  git(repo, 'remote', 'add', 'origin', origin)
})

/** A tag the maintainer or an earlier release made on its own commit. */
function tagged(tag: string) {
  const sha = commit(`for ${tag}`)
  git(repo, 'tag', '-a', tag, '-m', tag, sha)
  return sha
}

const remoteTags = () => git(origin, 'tag', '--list').split('\n').filter(Boolean).sort()

describe('next-release-tag.sh', () => {
  test('tags the commit with the next patch version and pushes it', () => {
    tagged('v0.4.0')
    const after = commit('a change')
    const result = run(after)

    expect(result).toMatchObject({ ok: true, output: 'tag=v0.4.1' })
    expect(git(repo, 'rev-list', '-n', '1', 'v0.4.1')).toBe(after)
    expect(remoteTags()).toEqual(['v0.4.1'])
  })

  test('counts up from the highest version, not the latest one made', () => {
    tagged('v0.9.0')
    tagged('v0.10.0')
    tagged('v0.9.5')
    expect(run(commit('a change')).output).toBe('tag=v0.10.1')
  })

  test('leaves pre-release tags out', () => {
    tagged('v0.4.0')
    tagged('v0.4.1-rc.1')
    tagged('v0.5.0-beta')
    expect(run(commit('a change')).output).toBe('tag=v0.4.1')
  })

  test('releases a push that changes only docs or .github', () => {
    tagged('v0.4.0')
    writeFileSync(join(repo, 'README.md'), 'docs\n')
    git(repo, 'add', 'README.md')
    git(repo, 'commit', '--quiet', '-m', 'Docs only')
    expect(run(git(repo, 'rev-parse', 'HEAD')).output).toBe('tag=v0.4.1')
  })

  test('reuses the version tag a commit already carries, as on a re-run', () => {
    tagged('v0.4.0')
    const after = commit('a change')
    expect(run(after).output).toBe('tag=v0.4.1')
    expect(run(after).output).toBe('tag=v0.4.1')
    expect(remoteTags()).toEqual(['v0.4.1'])
  })

  test('reuses the highest version tag when a commit carries two', () => {
    const after = commit('a change')
    git(repo, 'tag', '-a', 'v0.4.0', '-m', 'v0.4.0', after)
    git(repo, 'tag', '-a', 'v0.3.9', '-m', 'v0.3.9', after)
    expect(run(after).output).toBe('tag=v0.4.0')
  })

  test('ignores a pre-release tag the commit carries', () => {
    tagged('v0.4.0')
    const after = commit('a change')
    git(repo, 'tag', '-a', 'v0.4.5-rc.1', '-m', 'rc', after)
    expect(run(after).output).toBe('tag=v0.4.1')
  })

  test('fails, tagging nothing, when there is no version tag to count up from', () => {
    const after = commit('a change')
    git(repo, 'tag', '-a', 'v0.1.0-rc.1', '-m', 'rc', after)
    const result = run(after)

    expect(result).toMatchObject({ ok: false, output: '' })
    expect(result.stdout).toContain('No vX.Y.Z tag to count up from')
    expect(remoteTags()).toEqual([])
  })
})
