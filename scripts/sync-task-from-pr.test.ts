// Tests .github/scripts/sync-task-from-pr.sh (ADR 48) through its command line, with the stub Orbit
// in orbit-stub.ts. Run with `pnpm test:scripts`.
import { describe, expect, test } from 'vitest'
import { orbitScript, type Run } from './orbit-stub.ts'

const PR_URL = 'https://github.com/jobanmendpara/myvgc/pull/901'
const run = orbitScript('.github/scripts/sync-task-from-pr.sh', {
  PR_BODY: 'Closes MYVGC-12\n\n## Summary',
  PR_STATE: 'open',
  PR_MERGED: 'false',
  PR_URL,
})
const MERGED = { PR_STATE: 'closed', PR_MERGED: 'true' }
const CLOSED = { PR_STATE: 'closed', PR_MERGED: 'false' }

const at = (status_id: string, identifier = 'MYVGC-12') => ({
  identifier,
  title: 'A task',
  status_id,
})
/** The status moves a run made, as `MYVGC-12 s-done`. */
const moves = (result: Run) =>
  result.writes
    .filter((write) => write.method === 'PATCH')
    .map((write) => `${write.path.replace('/tasks/', '')} ${write.body.status_id}`)

describe.concurrent('sync-task-from-pr.sh', () => {
  test('moves the task to In review and links the PR when it opens', async () => {
    const result = await run({}, { tasks: [at('s-progress')] })
    expect(result.code).toBe(0)
    expect(moves(result)).toEqual(['MYVGC-12 s-review'])
    expect(result.writes[1]).toEqual({
      method: 'POST',
      path: '/tasks/MYVGC-12/comments',
      body: { body: `In review: ${PR_URL}` },
    })
  })

  test('writes nothing when the task is already In review', async () => {
    const result = await run({}, { tasks: [at('s-review')] })
    expect(result.code).toBe(0)
    expect(result.writes).toHaveLength(0)
  })

  test.each(['s-backlog', 's-todo', 's-progress', 's-review'])(
    'moves the task from %s to Done when the PR merges',
    async (status) => {
      const result = await run(MERGED, { tasks: [at(status)] })
      expect(moves(result)).toEqual(['MYVGC-12 s-done'])
      expect(result.writes).toHaveLength(1)
    },
  )

  test('moves the task back to In progress when the PR closes unmerged', async () => {
    const result = await run(CLOSED, { tasks: [at('s-review')] })
    expect(moves(result)).toEqual(['MYVGC-12 s-progress'])
  })

  test('leaves a task that was moved out of In review when the PR closes unmerged', async () => {
    const result = await run(CLOSED, { tasks: [at('s-todo')] })
    expect(result.code).toBe(0)
    expect(result.writes).toHaveLength(0)
  })

  test.each(['s-done', 's-not-planned', 's-duplicate'])(
    'never moves a task at %s',
    async (status) => {
      for (const env of [{}, MERGED, CLOSED]) {
        const result = await run(env, { tasks: [at(status)] })
        expect(result.code).toBe(0)
        expect(result.writes).toHaveLength(0)
      }
    },
  )

  test.each([
    'Related to MYVGC-12',
    'Part of MYVGC-12',
    "This doesn't close MYVGC-12",
    'Not yet: closes MYVGC-12',
    'Closes #12',
    'Closes MYVGC-12a',
    'Closes OTHER-12',
    '',
  ])('asks Orbit nothing for the body %j', async (PR_BODY) => {
    const result = await run({ ...MERGED, PR_BODY }, { tasks: [at('s-progress')] })
    expect(result.code).toBe(0)
    expect(result.requests).toHaveLength(0)
  })

  test.each(['closes myvgc-12', '## Why\r\n\r\nCloses MYVGC-12\r\nMore', 'Closes MYVGC-12.'])(
    'reads the task from the body %j',
    async (PR_BODY) => {
      const result = await run({ ...MERGED, PR_BODY }, { tasks: [at('s-progress')] })
      expect(moves(result)).toEqual(['MYVGC-12 s-done'])
    },
  )

  test('runs nothing the body holds', async () => {
    const PR_BODY = 'Closes MYVGC-12 $(touch /tmp/never) `exit 7`; exit 8'
    const result = await run({ ...MERGED, PR_BODY }, { tasks: [at('s-progress')] })
    expect(result.code).toBe(0)
    expect(moves(result)).toEqual(['MYVGC-12 s-done'])
  })

  test('moves every task the body closes, and fails when one does not exist', async () => {
    const result = await run(
      { ...MERGED, PR_BODY: 'Closes MYVGC-11\nCloses MYVGC-12' },
      { tasks: [at('s-progress')] },
    )
    expect(moves(result)).toEqual(['MYVGC-12 s-done'])
    expect(result.code).toBe(1)
    expect(result.stderr).toContain('/tasks/MYVGC-11: HTTP 404 not_found')
    expect(result.stdout + result.stderr).not.toContain(result.url)
  })

  test('reads the task again and retries when someone edited it meanwhile', async () => {
    const result = await run(MERGED, {
      tasks: [at('s-review')],
      fail: { request: 'PATCH /tasks/MYVGC-12', status: 409, code: 'conflict', times: 1 },
    })
    expect(result.code).toBe(0)
    expect(result.requests.filter((name) => name === 'GET /tasks/MYVGC-12')).toHaveLength(2)
    expect(result.stdout).toContain('MYVGC-12 moved to Done.')
  })

  test('exits 1 when Orbit keeps refusing the move', async () => {
    const result = await run(MERGED, {
      tasks: [at('s-review')],
      fail: { request: 'PATCH /tasks/MYVGC-12', status: 403, code: 'insufficient_scope' },
    })
    expect(result.code).toBe(1)
    expect(result.writes).toHaveLength(3)
  })
})
