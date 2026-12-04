// Tests .github/scripts/report-picture-gaps.sh (DEV-482) through its command line, with the stub
// `curl` in linear-stub.ts. Run with `pnpm test:scripts`.
import { describe, expect, test } from 'vitest'
import { linearScript, type Run } from './linear-stub.ts'

const REPORT = '### Species and forms with no Sprite\n\n- Syclant (`syclant`)'
const TITLE = 'Missing or leftover Sprites and Item icons'

const run = linearScript('report-picture-gaps.sh', {
  LINEAR_API_KEY: 'lin_api_test',
  REPORT,
  RUN_URL: 'https://github.com/jobanmendpara/myvgc/actions/runs/42',
  REPO: 'jobanmendpara/myvgc',
  SHA: 'abcdef1234567890abcdef1234567890abcdef12',
  TEST_RUN: 'false',
})

const created = (result: Run) => result.requests[1]!.variables.input as Record<string, unknown>

/** The open issue as Linear's search answers it: its description, and any comments. */
const openIssue = (description: string, comments: { body: string; createdAt: string }[] = []) =>
  JSON.stringify({
    id: 'issue-1',
    url: 'https://linear.app/mendpara/issue/DEV-800',
    description,
    comments: { nodes: comments },
  })

/** What the script writes to Linear for a list, as a new issue's description. */
async function reportOf(report: string): Promise<string> {
  return created(await run({ REPORT: report })).description as string
}

describe.concurrent('report-picture-gaps.sh', () => {
  test('creates a Chore in DEV, project MyVGC, listing the gaps, when none is open', async () => {
    const result = await run()
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://linear.app/mendpara/issue/DEV-900')
    expect(result.requests).toHaveLength(2)

    const [search] = result.requests
    expect(search!.auth).toBe('lin_api_test')
    expect(search!.variables).toEqual({ title: TITLE })
    expect(search!.query).toContain('key: { eq: "DEV" }')
    expect(search!.query).toContain('name: { eq: "Chore" }')
    expect(search!.query).toContain('nin: ["completed", "canceled"]')

    expect(created(result)).toMatchObject({
      title: TITLE,
      teamId: '18131534-78d0-4eb6-958b-891cf9589e24',
      projectId: '2ba54eca-9380-4b28-aa8d-017452d66ad0',
      labelIds: ['855d52ab-b02a-4d91-bfe9-52eedf4495d6'],
    })
    const description = created(result).description as string
    expect(description).toContain(`\n\n${REPORT}\n\n`)
    expect(description).toContain('- Run: https://github.com/jobanmendpara/myvgc/actions/runs/42')
    expect(description).toContain(
      '- Commit: [`abcdef1`](https://github.com/jobanmendpara/myvgc/commit/abcdef1234567890abcdef1234567890abcdef12)',
    )
  })

  test('comments on the open issue when the list has changed', async () => {
    const before = await reportOf('- an earlier list')
    const result = await run({ OPEN_ISSUE: openIssue(before) })
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://linear.app/mendpara/issue/DEV-800')
    expect(result.requests).toHaveLength(2)
    const comment = result.requests[1]!
    expect(comment.query).toContain('commentCreate')
    expect(comment.variables.id).toBe('issue-1')
    expect(comment.variables.body).toContain(`\n\n${REPORT}\n\n`)
  })

  test('says nothing more while the open issue already has this list', async () => {
    const result = await run({ OPEN_ISSUE: openIssue(await reportOf(REPORT)) })
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://linear.app/mendpara/issue/DEV-800')
    expect(result.stderr).toContain("The list hasn't changed")
    expect(result.requests).toHaveLength(1)
  })

  test('goes by the newest report, whatever order Linear answers in', async () => {
    const current = await reportOf(REPORT)
    const other = await reportOf('- another list')
    const comments = [
      { body: 'I will look at this.', createdAt: '2026-12-07T09:00:00.000Z' },
      { body: current, createdAt: '2026-12-06T06:00:00.000Z' },
      { body: other, createdAt: '2026-12-05T06:00:00.000Z' },
    ]
    const same = await run({ OPEN_ISSUE: openIssue(other, comments) })
    expect(same.requests).toHaveLength(1)

    // The list went back to the description's after a different one: that is news.
    const back = await run({ OPEN_ISSUE: openIssue(current, [{ ...comments[2]! }]) })
    expect(back.requests).toHaveLength(2)
  })

  test('does nothing, and never calls Linear, when there are no gaps', async () => {
    const result = await run({ REPORT: '' })
    expect(result.code).toBe(0)
    expect(result.stdout).toBe('')
    expect(result.requests).toHaveLength(0)
  })

  test('marks a run started by hand as a test', async () => {
    const result = await run({ TEST_RUN: 'true' })
    expect(created(result).description).toContain(
      'This is a test of the reporter, started by hand, not a real gap.',
    )
  })

  test.each(['search', 'create'])('exits 1 when Linear fails the %s', async (kind) => {
    const result = await run({ CURL_FAIL: kind })
    expect(result.code).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain("Linear's API failed")
  })

  test('exits 1 when Linear refuses the comment', async () => {
    const result = await run({ OPEN_ISSUE: openIssue(''), NOT_DONE: 'comment' })
    expect(result.code).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain("Linear didn't add the comment")
  })

  test('exits without calling Linear when the key is missing', async () => {
    const result = await run({ LINEAR_API_KEY: '' })
    expect(result.code).not.toBe(0)
    expect(result.stderr).toContain('LINEAR_API_KEY is not set')
    expect(result.requests).toHaveLength(0)
  })
})
