// Tests .github/scripts/report-failed-run.sh (DEV-379, DEV-405) through its command line, with a
// stub `gh` first on PATH that answers the GitHub Issues commands. Each case checks the exit code,
// what was printed and the `gh` calls the script made. Run with `pnpm test:scripts`.
import { describe, expect, test } from 'vitest'
import { flag, ghScript } from './gh-stub.ts'

const issue = (title: string, number = 800) => ({
  number,
  title,
  url: `https://github.com/jobanmendpara/myvgc/issues/${number}`,
})
const OPEN_BUG = JSON.stringify([issue('Release workflow failed')])

const run = ghScript('report-failed-run.sh', {
  GH_TOKEN: 'ghs_test',
  WORKFLOW: 'Release',
  RUN_URL: 'https://github.com/jobanmendpara/myvgc/actions/runs/42',
  REPO: 'jobanmendpara/myvgc',
  SHA: 'abcdef1234567890abcdef1234567890abcdef12',
  TAG: 'v0.3.1',
  TEST_RUN: 'false',
})

describe.concurrent('report-failed-run.sh', () => {
  test('creates a Bug with the run, tag and commit when none is open', async () => {
    const result = await run()
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://github.com/jobanmendpara/myvgc/issues/900')
    expect(result.calls.map((call) => call.kind)).toEqual(['list', 'create'])

    const [search, create] = result.calls
    expect(search!.token).toBe('ghs_test')
    expect(flag(search!, '--repo')).toBe('jobanmendpara/myvgc')
    expect(flag(search!, '--label')).toBeUndefined()
    expect(flag(search!, '--state')).toBe('open')
    expect(flag(search!, '--search')).toBe('"Release workflow failed" in:title type:Bug')

    expect(flag(create!, '--repo')).toBe('jobanmendpara/myvgc')
    expect(flag(create!, '--title')).toBe('Release workflow failed')
    expect(flag(create!, '--type')).toBe('Bug')
    expect(flag(create!, '--label')).toBeUndefined()
    expect(flag(create!, '--body')).toBe(
      [
        'Release failed.',
        '',
        '- Run: https://github.com/jobanmendpara/myvgc/actions/runs/42',
        '- Tag: `v0.3.1`',
        '- Commit: [`abcdef1`](https://github.com/jobanmendpara/myvgc/commit/abcdef1234567890abcdef1234567890abcdef12)',
      ].join('\n'),
    )
  })

  test('comments on the open Bug instead of creating another', async () => {
    const result = await run({ OPEN_ISSUES: OPEN_BUG })
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://github.com/jobanmendpara/myvgc/issues/800')
    expect(result.calls.map((call) => call.kind)).toEqual(['list', 'comment'])
    const comment = result.calls[1]!
    expect(comment.args.slice(0, 3)).toEqual(['issue', 'comment', '800'])
    expect(flag(comment, '--repo')).toBe('jobanmendpara/myvgc')
    expect(flag(comment, '--body')).toMatch(
      /^Release failed again\.\n\n- Run: https:\/\/github\.com\/.*\/runs\/42\n/,
    )
  })

  test('ignores an open Bug whose title only resembles the one it looks for', async () => {
    const similar = JSON.stringify([
      issue('Release workflow failed again', 801),
      issue('Auto-release workflow failed', 802),
    ])
    const result = await run({ OPEN_ISSUES: similar })
    expect(result.calls.map((call) => call.kind)).toEqual(['list', 'create'])
  })

  test('comments on the one whose title matches exactly, among several', async () => {
    const several = JSON.stringify([
      issue('Release workflow failed again', 801),
      issue('Release workflow failed', 802),
    ])
    const result = await run({ OPEN_ISSUES: several })
    expect(result.stdout.trim()).toBe('https://github.com/jobanmendpara/myvgc/issues/802')
    expect(result.calls[1]!.args.slice(0, 3)).toEqual(['issue', 'comment', '802'])
  })

  test('titles the Bug after the workflow that failed', async () => {
    const result = await run({ WORKFLOW: 'Auto-release' })
    expect(flag(result.calls[0]!, '--search')).toBe(
      '"Auto-release workflow failed" in:title type:Bug',
    )
    expect(flag(result.calls[1]!, '--title')).toBe('Auto-release workflow failed')
  })

  test('says "none" when the run has no tag', async () => {
    const result = await run({ TAG: '' })
    expect(flag(result.calls[1]!, '--body')).toContain('- Tag: none\n')
  })

  test('marks a run started by hand as a test', async () => {
    const result = await run({ TEST_RUN: 'true' })
    expect(flag(result.calls[1]!, '--body')).toMatch(
      /\n\nThis is a test of the reporter, started by hand, not a real failure\.$/,
    )
  })

  test.each(['list', 'create', 'comment'])('exits 1 when gh fails the %s', async (kind) => {
    const result = await run({
      OPEN_ISSUES: kind === 'comment' ? OPEN_BUG : '[]',
      GH_FAIL: kind,
    })
    expect(result.code).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain('gh: Something went wrong')
  })

  test('exits without calling gh when the token is missing', async () => {
    const result = await run({ GH_TOKEN: '' })
    expect(result.code).not.toBe(0)
    expect(result.stderr).toContain('GH_TOKEN is not set')
    expect(result.calls).toHaveLength(0)
  })

  test('calls nothing at Linear', async () => {
    const result = await run({ LINEAR_API_KEY: 'lin_api_test' })
    expect(result.code).toBe(0)
    expect(result.stderr).not.toMatch(/linear/i)
    expect(result.calls.every((call) => call.kind !== 'other')).toBe(true)
  })
})
