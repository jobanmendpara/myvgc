// Tests .github/scripts/report-picture-gaps.sh (DEV-482, ADR 48) through its command line, with the
// stub Orbit in orbit-stub.ts. Run with `pnpm test:scripts`.
import { describe, expect, test } from 'vitest'
import { orbitScript, type Task } from './orbit-stub.ts'

const REPORT = '### Species and forms with no Sprite\n\n- Syclant (`syclant`)'
const TITLE = 'Missing or leftover Sprites and Item icons'

const run = orbitScript('.github/scripts/report-picture-gaps.sh', {
  REPORT,
  RUN_URL: 'https://github.com/jobanmendpara/myvgc/actions/runs/42',
  REPO: 'jobanmendpara/myvgc',
  SHA: 'abcdef1234567890abcdef1234567890abcdef12',
  TEST_RUN: 'false',
})

/** Orbit with the report's task open: its description, and any comments. */
const open = (description: string, comments: Task['comments'] = [], title = TITLE) => ({
  tasks: [{ identifier: 'MYVGC-800', title, description, comments }],
})

/** What the script writes to Orbit for a list, as a new task's description. */
async function reportOf(report: string): Promise<string> {
  return (await run({ REPORT: report })).writes[0]!.body.description
}

describe.concurrent('report-picture-gaps.sh', () => {
  test('creates a Chore listing the gaps when none is open', async () => {
    const result = await run()
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('MYVGC-900')
    expect(result.writes).toHaveLength(1)
    const { path, body } = result.writes[0]!
    expect(path).toBe('/tasks')
    expect(body).toMatchObject({ title: TITLE, status_id: 's-todo', label_ids: ['l-chore'] })
    expect(body.description).toContain(`\n\n${REPORT}\n\n`)
    expect(body.description).toContain(
      '- Run: https://github.com/jobanmendpara/myvgc/actions/runs/42',
    )
    expect(body.description).toContain(
      '- Commit: [`abcdef1`](https://github.com/jobanmendpara/myvgc/commit/abcdef1234567890abcdef1234567890abcdef12)',
    )
  })

  test('comments on the open task when the list has changed', async () => {
    const result = await run({}, open(await reportOf('- an earlier list')))
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('MYVGC-800')
    expect(result.writes.map((write) => write.path)).toEqual(['/tasks/MYVGC-800/comments'])
    expect(result.writes[0]!.body.body).toContain(`\n\n${REPORT}\n\n`)
  })

  test('ignores an open task whose title only resembles the report', async () => {
    const result = await run({}, open('', [], `${TITLE} (old)`))
    expect(result.writes.map((write) => write.path)).toEqual(['/tasks'])
  })

  test('says nothing more while the open task already has this list', async () => {
    const result = await run({}, open(await reportOf(REPORT)))
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('MYVGC-800')
    expect(result.stderr).toContain("The list hasn't changed")
    expect(result.writes).toHaveLength(0)
  })

  test('goes by the newest report, whatever order Orbit answers in', async () => {
    const current = await reportOf(REPORT)
    const other = await reportOf('- another list')
    const comments = [
      { body: 'I will look at this.', created_at: '2026-12-07T09:00:00.000Z' },
      { body: current, created_at: '2026-12-06T06:00:00.000Z' },
      { body: other, created_at: '2026-12-05T06:00:00.000Z' },
    ]
    const same = await run({}, open(other, comments))
    expect(same.writes).toHaveLength(0)

    // The list went back to the description's after a different one: that is news.
    const back = await run({}, open(current, [comments[2]!]))
    expect(back.writes).toHaveLength(1)
  })

  test('does nothing, and never calls Orbit, when there are no gaps', async () => {
    const result = await run({ REPORT: '' })
    expect(result.code).toBe(0)
    expect(result.stdout).toBe('')
    expect(result.requests).toHaveLength(0)
  })

  test('marks a run started by hand as a test', async () => {
    const result = await run({ TEST_RUN: 'true' })
    expect(result.writes[0]!.body.description).toContain(
      'This is a test of the reporter, started by hand, not a real gap.',
    )
  })

  test.each([
    'GET /tasks',
    'POST /tasks',
    'GET /tasks/MYVGC-800/comments',
    'POST /tasks/MYVGC-800/comments',
  ])('exits 1 when Orbit refuses %s', async (request) => {
    const result = await run(
      {},
      {
        ...(request.includes('MYVGC') ? open('') : {}),
        fail: { request, status: 500, code: 'internal_error' },
      },
    )
    expect(result.code).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain('HTTP 500 internal_error')
  })

  test('exits without a request when the token is missing', async () => {
    const result = await run({ ORBIT_TOKEN: '' })
    expect(result.code).not.toBe(0)
    expect(result.stderr).toContain('ORBIT_TOKEN is not set')
    expect(result.requests).toHaveLength(0)
  })
})
