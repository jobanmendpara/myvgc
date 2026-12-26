// Tests .github/scripts/released-tag.sh, which decides from the tags on a released commit whether
// "Deploy UAT" deploys it, and which version (ADR 50, MYVGC-906), through its command line. Run
// with `pnpm test:scripts`.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'released-tag.sh')

let dir: string
let runs = 0

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'released-tag-'))
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

/** Runs the script on the commit's tag names, as GitHub lists them, one per line. */
function run(...tags: string[]) {
  const output = join(dir, `output-${runs++}`)
  writeFileSync(output, '')
  const stdout = execFileSync(script, {
    input: tags.join('\n'),
    encoding: 'utf8',
    stdio: 'pipe',
    env: { ...process.env, GITHUB_OUTPUT: output },
  })
  return { stdout, output: readFileSync(output, 'utf8').trim().split('\n') }
}

describe('released-tag.sh', () => {
  test('deploys a Release tag, without the v', () => {
    const result = run('v0.4.9')
    expect(result.output).toEqual(['deploy=true', 'tag=0.4.9'])
    expect(result.stdout).toContain('Released v0.4.9')
  })

  test('deploys a Hotfix tag, which only the maintainer pushes', () => {
    const result = run('v0.4.7-hotfix.1')
    expect(result.output).toEqual(['deploy=true', 'tag=0.4.7-hotfix.1'])
    expect(result.stdout).toContain('Released the Hotfix v0.4.7-hotfix.1')
  })

  test.each([
    ['a release candidate', 'v0.5.0-rc.1'],
    ['a beta', 'v0.5.0-beta.2'],
    ['a Hotfix tag without its number', 'v0.4.7-hotfix'],
    ['a Hotfix tag with another suffix after it', 'v0.4.7-hotfix.1-rc.1'],
    ['a Hotfix tag in capitals', 'v0.4.7-HOTFIX.1'],
    ['a version without the v', '0.4.9'],
    ['a tag that is not a version', 'backup-2026-12-25'],
  ])('skips %s (%s), with a notice', (_name, tag) => {
    const result = run(tag)
    expect(result.output).toEqual(['deploy=false', 'tag='])
    expect(result.stdout).toContain('::notice title=Deploy skipped::')
  })

  test('skips a commit with no tags', () => {
    expect(run().output).toEqual(['deploy=false', 'tag='])
  })

  test('takes a Release tag over a Hotfix tag on the same commit', () => {
    expect(run('v0.4.7-hotfix.1', 'v0.4.12').output).toEqual(['deploy=true', 'tag=0.4.12'])
  })

  test('takes a Release tag over another pre-release on the same commit', () => {
    expect(run('v0.5.0-rc.1', 'v0.4.12').output).toEqual(['deploy=true', 'tag=0.4.12'])
  })

  test('takes the highest Release tag, comparing numbers, not text', () => {
    expect(run('v0.4.9', 'v0.4.10').output).toEqual(['deploy=true', 'tag=0.4.10'])
  })

  test('takes the highest Hotfix tag, comparing numbers, not text', () => {
    expect(run('v0.4.7-hotfix.9', 'v0.4.7-hotfix.10').output).toEqual([
      'deploy=true',
      'tag=0.4.7-hotfix.10',
    ])
  })

  test('takes a Hotfix tag next to another pre-release', () => {
    expect(run('v0.5.0-rc.1', 'v0.4.7-hotfix.2').output).toEqual([
      'deploy=true',
      'tag=0.4.7-hotfix.2',
    ])
  })
})
