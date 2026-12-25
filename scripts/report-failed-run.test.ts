// Tests .github/scripts/report-failed-run.sh (DEV-379, ADR 48) through its command line, with the
// stub Orbit in orbit-stub.ts. Each case checks the exit code, what was printed and what the script
// wrote to Orbit. Run with `pnpm test:scripts`.
import { createServer } from 'node:net'
import { describe, expect, test } from 'vitest'
import { orbitScript } from './orbit-stub.ts'

const OPEN_BUG = { identifier: 'MYVGC-800', title: 'Release workflow failed' }

const run = orbitScript('.github/scripts/report-failed-run.sh', {
  WORKFLOW: 'Release',
  RUN_URL: 'https://github.com/jobanmendpara/myvgc/actions/runs/42',
  REPO: 'jobanmendpara/myvgc',
  SHA: 'abcdef1234567890abcdef1234567890abcdef12',
  TAG: 'v0.3.1',
  TEST_RUN: 'false',
  ORBIT_ASSIGNEE_ID: '',
})

describe.concurrent('report-failed-run.sh', () => {
  test('creates a Bug at To Do with the run, tag and commit when none is open', async () => {
    const result = await run()
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('MYVGC-900')
    expect([...result.tokens]).toEqual(['Bearer orb_test'])
    expect(result.writes).toEqual([
      {
        method: 'POST',
        path: '/tasks',
        body: {
          project_id: 'p1',
          status_id: 's-todo',
          label_ids: ['l-bug'],
          title: 'Release workflow failed',
          description: [
            'Release failed.',
            '',
            '- Run: https://github.com/jobanmendpara/myvgc/actions/runs/42',
            '- Tag: `v0.3.1`',
            '- Commit: [`abcdef1`](https://github.com/jobanmendpara/myvgc/commit/abcdef1234567890abcdef1234567890abcdef12)',
          ].join('\n'),
        },
      },
    ])
  })

  test('assigns a new Bug to ORBIT_ASSIGNEE_ID, so the maintainer is notified', async () => {
    const result = await run({ ORBIT_ASSIGNEE_ID: 'u-maintainer' })
    expect(result.code).toBe(0)
    expect(result.writes[0]!.body.assignee_ids).toEqual(['u-maintainer'])
  })

  test('still creates the Bug, unassigned, when Orbit refuses the assignee', async () => {
    const result = await run(
      { ORBIT_ASSIGNEE_ID: 'u-gone' },
      { fail: { request: 'POST /tasks', status: 400, code: 'invalid_request', times: 1 } },
    )
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('MYVGC-900')
    expect(result.writes.map((write) => write.body.assignee_ids)).toEqual([['u-gone'], undefined])
    expect(result.stderr).toContain('::warning::')
  })

  test('only comments on an open Bug, leaving its assignees', async () => {
    const result = await run(
      { ORBIT_ASSIGNEE_ID: 'u-maintainer' },
      { tasks: [{ ...OPEN_BUG, status_id: 's-todo' }] },
    )
    expect(result.writes.map((write) => [write.method, write.path])).toEqual([
      ['POST', '/tasks/MYVGC-800/comments'],
    ])
  })

  test.each(['s-backlog', 's-todo', 's-progress', 's-review'])(
    'comments on the Bug open at %s instead of creating another',
    async (status_id) => {
      const result = await run({}, { tasks: [{ ...OPEN_BUG, status_id }] })
      expect(result.code).toBe(0)
      expect(result.stdout.trim()).toBe('MYVGC-800')
      expect(result.writes).toHaveLength(1)
      expect(result.writes[0]!.path).toBe('/tasks/MYVGC-800/comments')
      expect(result.writes[0]!.body.body).toMatch(
        /^Release failed again\.\n\n- Run: https:\/\/github\.com\/.*\/runs\/42\n/,
      )
    },
  )

  test.each(['s-done', 's-not-planned', 's-duplicate'])(
    'creates a new Bug when the last one is at %s',
    async (status_id) => {
      const result = await run({}, { tasks: [{ ...OPEN_BUG, status_id }] })
      expect(result.writes.map((write) => write.path)).toEqual(['/tasks'])
    },
  )

  test('ignores open tasks that only resemble or mention the title', async () => {
    const result = await run(
      {},
      {
        tasks: [
          { identifier: 'MYVGC-801', title: 'Release workflow failed again' },
          { identifier: 'MYVGC-802', title: 'Other', description: 'Release workflow failed' },
        ],
      },
    )
    expect(result.writes.map((write) => write.path)).toEqual(['/tasks'])
  })

  test('finds the exact title on a later page', async () => {
    const similar = { identifier: 'MYVGC-801', title: 'Release workflow failed again' }
    const result = await run({}, { tasks: [similar, similar, similar, OPEN_BUG], pageSize: 2 })
    expect(result.stdout.trim()).toBe('MYVGC-800')
  })

  test('copes with more text than fits in a command-line argument', async () => {
    const long = {
      identifier: 'MYVGC-801',
      title: 'Other',
      description: `Release workflow failed ${'x'.repeat(50_000)}`,
    }
    const result = await run({}, { tasks: [long, long, long, long, OPEN_BUG] })
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('MYVGC-800')
  })

  test('titles the Bug after the workflow that failed', async () => {
    const result = await run({ WORKFLOW: 'Auto-release' })
    expect(result.writes[0]!.body.title).toBe('Auto-release workflow failed')
  })

  test('says "none" when the run has no tag', async () => {
    const result = await run({ TAG: '' })
    expect(result.writes[0]!.body.description).toContain('- Tag: none\n')
  })

  test('marks a run started by hand as a test', async () => {
    const result = await run({ TEST_RUN: 'true' })
    expect(result.writes[0]!.body.description).toMatch(
      /\n\nThis is a test of the reporter, started by hand, not a real failure\.$/,
    )
  })

  test.each(['GET /me', 'GET /tasks', 'POST /tasks', 'POST /tasks/MYVGC-800/comments'])(
    'exits 1 when Orbit refuses %s, without printing its address',
    async (request) => {
      const result = await run(
        {},
        {
          tasks: request.endsWith('comments') ? [OPEN_BUG] : [],
          fail: { request, status: 500, code: 'internal_error' },
        },
      )
      expect(result.code).toBe(1)
      expect(result.stdout).toBe('')
      expect(result.stderr).toContain('HTTP 500 internal_error')
      expect(result.stderr).not.toContain(result.url)
    },
  )

  test('retries a busy Orbit', async () => {
    const result = await run(
      { ORBIT_RETRIES: '1' },
      { fail: { request: 'POST /tasks', status: 503, code: 'task_busy', times: 1 } },
    )
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('MYVGC-900')
    expect(result.writes).toHaveLength(2)
  })

  test("exits 1 without naming the host when Orbit can't be reached", async () => {
    const result = await run({ ORBIT_URL: 'http://orbit.invalid' })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain("Orbit didn't answer GET")
    expect(result.stderr).not.toContain('orbit.invalid')
  })

  test('says how far it got when Orbit connects but never replies, and gives up after ORBIT_MAX_TIME', async () => {
    // Takes the connection and says nothing, as a firewall that drops packets after the handshake.
    const silent = createServer(() => undefined)
    await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve))
    try {
      const { port } = silent.address() as { port: number }
      const started = Date.now()
      const result = await run({
        ORBIT_URL: `http://127.0.0.1:${port}`,
        ORBIT_MAX_TIME: '1',
        ORBIT_CONNECT_TIMEOUT: '1',
      })
      expect(result.code).toBe(1)
      expect(result.stderr).toMatch(
        /didn't answer GET \/me \(curl exit 28\): connected in [\d.]+ s but got no reply\./,
      )
      expect(result.stderr).not.toContain(`${port}`)
      expect(Date.now() - started).toBeLessThan(10_000)
    } finally {
      silent.close()
    }
  })

  test('says it never connected when nothing listens', async () => {
    const closed = createServer()
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve))
    const { port } = closed.address() as { port: number }
    await new Promise((resolve) => closed.close(resolve))
    const result = await run({ ORBIT_URL: `http://127.0.0.1:${port}` })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain('never connected')
    expect(result.stderr).not.toContain(`${port}`)
  })

  test("names the runner's IP when it never connected", async () => {
    const lookup = createServer((socket) =>
      socket.end('HTTP/1.1 200 OK\r\nConnection: close\r\n\r\n203.0.113.7\n'),
    )
    await new Promise<void>((resolve) => lookup.listen(0, '127.0.0.1', resolve))
    const closed = createServer()
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve))
    const { port } = closed.address() as { port: number }
    await new Promise((resolve) => closed.close(resolve))
    try {
      const { port: lookupPort } = lookup.address() as { port: number }
      const result = await run({
        ORBIT_URL: `http://127.0.0.1:${port}`,
        RUNNER_IP_URL: `http://127.0.0.1:${lookupPort}`,
      })
      expect(result.code).toBe(1)
      expect(result.stderr).toContain('never connected from 203.0.113.7.')
    } finally {
      lookup.close()
    }
  })

  test.each(['ORBIT_TOKEN', 'ORBIT_URL'])(
    'exits without a request when %s is missing',
    async (name) => {
      const result = await run({ [name]: '' })
      expect(result.code).not.toBe(0)
      expect(result.stderr).toContain(`${name} is not set`)
      expect(result.requests).toHaveLength(0)
    },
  )

  test("exits 1 when the token can't see the project", async () => {
    const result = await run({}, { projectKey: 'ELSE' })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain("can't see a project with the key MYVGC")
  })

  test('exits 1 when the Bug label is gone', async () => {
    const result = await run({}, { labels: [] })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain('no status or label named "Bug"')
    expect(result.writes).toHaveLength(0)
  })
})
