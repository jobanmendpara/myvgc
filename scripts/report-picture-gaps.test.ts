// Tests .github/scripts/report-picture-gaps.sh (DEV-482, DEV-405) through its command line, with
// the stub `gh` in gh-stub.ts. Run with `pnpm test:scripts`.
import { describe, expect, test } from 'vitest'
import { flag, ghScript, type Run } from './gh-stub.ts'

const REPORT = '### Species and forms with no Sprite\n\n- Syclant (`syclant`)'
const TITLE = 'Missing or leftover Sprites and Item icons'

const run = ghScript('report-picture-gaps.sh', {
  GH_TOKEN: 'ghs_test',
  REPORT,
  RUN_URL: 'https://github.com/jobanmendpara/myvgc/actions/runs/42',
  REPO: 'jobanmendpara/myvgc',
  SHA: 'abcdef1234567890abcdef1234567890abcdef12',
  TEST_RUN: 'false',
})

const created = (result: Run) => result.calls[1]!

/** The open issue as `gh issue list --json` answers it: its body, and any comments. */
const openIssue = (
  body: string,
  comments: { body: string; createdAt: string }[] = [],
  title = TITLE,
) =>
  JSON.stringify([
    {
      number: 800,
      title,
      url: 'https://github.com/jobanmendpara/myvgc/issues/800',
      body,
      comments,
    },
  ])

/** What the script writes to GitHub for a list, as a new issue's body. */
async function reportOf(report: string): Promise<string> {
  return flag(created(await run({ REPORT: report })), '--body')!
}

describe.concurrent('report-picture-gaps.sh', () => {
  test('creates a Chore listing the gaps when none is open', async () => {
    const result = await run()
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://github.com/jobanmendpara/myvgc/issues/900')
    expect(result.calls.map((call) => call.kind)).toEqual(['list', 'create'])

    const [search] = result.calls
    expect(search!.token).toBe('ghs_test')
    expect(flag(search!, '--repo')).toBe('jobanmendpara/myvgc')
    expect(flag(search!, '--label')).toBeUndefined()
    expect(flag(search!, '--state')).toBe('open')
    expect(flag(search!, '--search')).toBe(`"${TITLE}" in:title type:Task`)

    expect(flag(created(result), '--repo')).toBe('jobanmendpara/myvgc')
    expect(flag(created(result), '--title')).toBe(TITLE)
    expect(flag(created(result), '--type')).toBe('Task')
    expect(flag(created(result), '--label')).toBe('Chore')
    const body = flag(created(result), '--body')!
    expect(body).toContain(`\n\n${REPORT}\n\n`)
    expect(body).toContain('- Run: https://github.com/jobanmendpara/myvgc/actions/runs/42')
    expect(body).toContain(
      '- Commit: [`abcdef1`](https://github.com/jobanmendpara/myvgc/commit/abcdef1234567890abcdef1234567890abcdef12)',
    )
  })

  test('comments on the open issue when the list has changed', async () => {
    const before = await reportOf('- an earlier list')
    const result = await run({ OPEN_ISSUES: openIssue(before) })
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://github.com/jobanmendpara/myvgc/issues/800')
    expect(result.calls.map((call) => call.kind)).toEqual(['list', 'comment'])
    const comment = result.calls[1]!
    expect(comment.args.slice(0, 3)).toEqual(['issue', 'comment', '800'])
    expect(flag(comment, '--body')).toContain(`\n\n${REPORT}\n\n`)
  })

  test('ignores an open issue whose title only resembles the report', async () => {
    const result = await run({ OPEN_ISSUES: openIssue('', [], `${TITLE} (old)`) })
    expect(result.calls.map((call) => call.kind)).toEqual(['list', 'create'])
  })

  test('says nothing more while the open issue already has this list', async () => {
    const result = await run({ OPEN_ISSUES: openIssue(await reportOf(REPORT)) })
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://github.com/jobanmendpara/myvgc/issues/800')
    expect(result.stderr).toContain("The list hasn't changed")
    expect(result.calls).toHaveLength(1)
  })

  test('goes by the newest report, whatever order GitHub answers in', async () => {
    const current = await reportOf(REPORT)
    const other = await reportOf('- another list')
    const comments = [
      { body: 'I will look at this.', createdAt: '2026-12-07T09:00:00Z' },
      { body: current, createdAt: '2026-12-06T06:00:00Z' },
      { body: other, createdAt: '2026-12-05T06:00:00Z' },
    ]
    const same = await run({ OPEN_ISSUES: openIssue(other, comments) })
    expect(same.calls).toHaveLength(1)

    // The list went back to the description's after a different one: that is news.
    const back = await run({ OPEN_ISSUES: openIssue(current, [{ ...comments[2]! }]) })
    expect(back.calls).toHaveLength(2)
  })

  test('does nothing, and never calls gh, when there are no gaps', async () => {
    const result = await run({ REPORT: '' })
    expect(result.code).toBe(0)
    expect(result.stdout).toBe('')
    expect(result.calls).toHaveLength(0)
  })

  test('marks a run started by hand as a test', async () => {
    const result = await run({ TEST_RUN: 'true' })
    expect(flag(created(result), '--body')).toContain(
      'This is a test of the reporter, started by hand, not a real gap.',
    )
  })

  test.each(['list', 'create'])('exits 1 when gh fails the %s', async (kind) => {
    const result = await run({ GH_FAIL: kind })
    expect(result.code).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain('gh: Something went wrong')
  })

  test('exits 1 when gh fails the comment', async () => {
    const result = await run({ OPEN_ISSUES: openIssue(''), GH_FAIL: 'comment' })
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
})
