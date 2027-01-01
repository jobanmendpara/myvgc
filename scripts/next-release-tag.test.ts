// Tests .github/scripts/next-release-tag.sh, which tags a push to `main` with the next patch version
// (ADR 43), through its command line against real repositories: a clone with a bare repository
// as its origin, so the push is real too. Run with `pnpm test:scripts`.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'next-release-tag.sh')

let dir: string
let origin: string
let repo: string

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim()

/** A new commit on the clone's main, pushed to origin's main as a merge would be. */
function commit(message: string) {
  git(repo, 'commit', '--quiet', '--allow-empty', '-m', message)
  git(repo, 'push', '--quiet', 'origin', 'HEAD:refs/heads/main')
  return git(repo, 'rev-parse', 'HEAD')
}

/** A new commit that changes a workflow file, pushed to origin's main. */
function workflowChange(message: string) {
  mkdirSync(join(repo, '.github', 'workflows'), { recursive: true })
  writeFileSync(join(repo, '.github', 'workflows', 'ci.yml'), `name: ${message}\n`)
  git(repo, 'add', '.github')
  git(repo, 'commit', '--quiet', '-m', message)
  git(repo, 'push', '--quiet', 'origin', 'HEAD:refs/heads/main')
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

  /** A commit that writes these files. */
  function changing(...files: string[]) {
    for (const file of files) {
      mkdirSync(dirname(join(repo, file)), { recursive: true })
      writeFileSync(join(repo, file), `${file}\n`)
      git(repo, 'add', file)
    }
    git(repo, 'commit', '--quiet', '-m', `Change ${files.join(', ')}`)
    return git(repo, 'rev-parse', 'HEAD')
  }

  test('tags nothing when only the iOS shell has changed since the last Release', () => {
    tagged('v0.4.0')
    changing('ios-shell/README.md')
    const result = run(changing('.github/workflows/ios-shell.yml'))

    expect(result).toMatchObject({ ok: true, output: 'tag=' })
    expect(result.stdout).toContain('Only the iOS shell has changed since v0.4.0')
    expect(remoteTags()).toEqual([])
  })

  test('releases a push that changes the iOS shell and the app', () => {
    tagged('v0.4.0')
    expect(run(changing('ios-shell/renew.sh', 'apps/web/app.vue')).output).toBe('tag=v0.4.1')
  })

  // Merges close together share a run, so an earlier one may still be waiting for its Release.
  test('releases a shell-only push when an earlier merge has no Release yet', () => {
    tagged('v0.4.0')
    changing('apps/web/app.vue')
    expect(run(changing('ios-shell/README.md')).output).toBe('tag=v0.4.1')
  })

  test('releases a push that changes a workflow file', () => {
    tagged('v0.4.0')
    expect(run(workflowChange('Change CI')).output).toBe('tag=v0.4.1')
  })

  // GitHub refuses GITHUB_TOKEN a tag whose commit's workflow files differ from main's (MYVGC-912).
  test('tags nothing when main has moved on with a workflow change', () => {
    tagged('v0.4.0')
    const after = commit('a change')
    const later = workflowChange('Change CI')
    const result = run(after)

    expect(result).toMatchObject({ ok: true, output: 'tag=' })
    expect(result.stdout).toContain('Release skipped')
    expect(remoteTags()).toEqual([])
    expect(run(later).output).toBe('tag=v0.4.1')
  })

  test('still tags when main has moved on without a workflow change', () => {
    tagged('v0.4.0')
    const after = workflowChange('Change CI')
    commit('a later change')
    expect(run(after).output).toBe('tag=v0.4.1')
    expect(git(repo, 'rev-list', '-n', '1', 'v0.4.1')).toBe(after)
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
