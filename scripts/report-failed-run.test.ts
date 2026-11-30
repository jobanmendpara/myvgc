// Tests .github/scripts/report-failed-run.sh (DEV-379) through its command line, with a stub `curl`
// first on PATH that answers Linear's GraphQL API. Each case checks the exit code, what was printed
// and the requests the script sent. Run with `pnpm test:scripts`.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'report-failed-run.sh')

// Saves each request's --data and Authorization header as one JSON line in CURL_CALLS, then answers
// by the request's kind. OPEN_BUG is the open Bug the search finds (none when unset). CURL_FAIL names
// a kind that fails with HTTP 500 the way `curl --fail-with-body` does; GRAPHQL_ERROR names one that
// answers 200 with GraphQL `errors`; NOT_DONE names a mutation that answers `success: false`.
const CURL_STUB = `#!/usr/bin/env bash
data= auth=
while (($#)); do
  case $1 in
    --data) data=$2; shift ;;
    -H) [[ $2 == Authorization:* ]] && auth=\${2#Authorization: }; shift ;;
  esac
  shift
done
jq -c --arg auth "$auth" '. + { auth: $auth }' <<<"$data" >>"$CURL_CALLS"
case $data in
  *commentCreate*) kind=comment ;;
  *issueCreate*) kind=create ;;
  *) kind=search ;;
esac
if [[ $kind == "\${CURL_FAIL:-}" ]]; then
  echo '{"error":"Internal Server Error"}'
  echo 'curl: (22) The requested URL returned error: 500' >&2
  exit 22
fi
if [[ $kind == "\${GRAPHQL_ERROR:-}" ]]; then
  echo '{"errors":[{"message":"Forbidden"}]}'
  exit 0
fi
if [[ $kind == "\${NOT_DONE:-}" ]]; then
  echo '{"data":{"commentCreate":{"success":false},"issueCreate":{"success":false,"issue":null}}}'
  exit 0
fi
case $kind in
  search) echo "{\\"data\\":{\\"issues\\":{\\"nodes\\":[\${OPEN_BUG:-}]}}}" ;;
  comment) echo '{"data":{"commentCreate":{"success":true}}}' ;;
  create) echo '{"data":{"issueCreate":{"success":true,"issue":{"url":"https://linear.app/mendpara/issue/DEV-900"}}}}' ;;
esac
`

const OPEN_BUG = '{"id":"bug-1","url":"https://linear.app/mendpara/issue/DEV-800"}'

const ENV = {
  LINEAR_API_KEY: 'lin_api_test',
  WORKFLOW: 'Release',
  RUN_URL: 'https://github.com/jobanmendpara/myvgc/actions/runs/42',
  REPO: 'jobanmendpara/myvgc',
  SHA: 'abcdef1234567890abcdef1234567890abcdef12',
  TAG: 'v0.3.1',
  TEST_RUN: 'false',
}

interface Request {
  query: string
  variables: Record<string, unknown>
  auth: string
}

interface Run {
  code: number
  stdout: string
  stderr: string
  requests: Request[]
}

let stub: string
let runs = 0

beforeAll(() => {
  stub = mkdtempSync(join(tmpdir(), 'report-failed-run-'))
  writeFileSync(join(stub, 'curl'), CURL_STUB)
  chmodSync(join(stub, 'curl'), 0o755)
})

afterAll(() => rmSync(stub, { recursive: true, force: true }))

function run(env: Record<string, string> = {}): Promise<Run> {
  const calls = join(stub, `calls-${runs++}`)
  writeFileSync(calls, '')
  return new Promise((resolve) => {
    execFile(
      script,
      {
        env: {
          ...process.env,
          PATH: `${stub}:${process.env.PATH}`,
          CURL_CALLS: calls,
          ...ENV,
          ...env,
        },
      },
      (error, stdout, stderr) => {
        const requests = readFileSync(calls, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((line) => JSON.parse(line) as Request)
        resolve({ code: error ? Number(error.code) : 0, stdout, stderr, requests })
      },
    )
  })
}

describe.concurrent('report-failed-run.sh', () => {
  test('creates a Bug in DEV, project MyVGC, with the run, tag and commit, when none is open', async () => {
    const result = await run()
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://linear.app/mendpara/issue/DEV-900')
    expect(result.requests).toHaveLength(2)

    const [search, create] = result.requests
    expect(search!.auth).toBe('lin_api_test')
    expect(search!.variables).toEqual({ title: 'Release workflow failed' })
    expect(search!.query).toContain('key: { eq: "DEV" }')
    expect(search!.query).toContain('name: { eq: "Bug" }')
    expect(search!.query).toContain('nin: ["completed", "canceled"]')

    expect(create!.query).toContain('issueCreate')
    expect(create!.variables).toEqual({
      input: {
        title: 'Release workflow failed',
        description: [
          'Release failed.',
          '',
          '- Run: https://github.com/jobanmendpara/myvgc/actions/runs/42',
          '- Tag: `v0.3.1`',
          '- Commit: [`abcdef1`](https://github.com/jobanmendpara/myvgc/commit/abcdef1234567890abcdef1234567890abcdef12)',
        ].join('\n'),
        teamId: '18131534-78d0-4eb6-958b-891cf9589e24',
        projectId: '2ba54eca-9380-4b28-aa8d-017452d66ad0',
        labelIds: ['4c48d465-0e50-4727-8a7e-19e6736def26'],
      },
    })
  })

  test('comments on the open Bug instead of creating another', async () => {
    const result = await run({ OPEN_BUG })
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe('https://linear.app/mendpara/issue/DEV-800')
    expect(result.requests).toHaveLength(2)
    const comment = result.requests[1]!
    expect(comment.query).toContain('commentCreate')
    expect(comment.variables.id).toBe('bug-1')
    expect(comment.variables.body).toMatch(
      /^Release failed again\.\n\n- Run: https:\/\/github\.com\/.*\/runs\/42\n/,
    )
  })

  test('titles the Bug after the workflow that failed', async () => {
    const result = await run({ WORKFLOW: 'Auto-release' })
    expect(result.requests[0]!.variables).toEqual({ title: 'Auto-release workflow failed' })
    expect((result.requests[1]!.variables.input as { title: string }).title).toBe(
      'Auto-release workflow failed',
    )
  })

  test('says "none" when the run has no tag', async () => {
    const result = await run({ TAG: '' })
    const input = result.requests[1]!.variables.input as { description: string }
    expect(input.description).toContain('- Tag: none\n')
  })

  test('marks a run started by hand as a test', async () => {
    const result = await run({ TEST_RUN: 'true' })
    const input = result.requests[1]!.variables.input as { description: string }
    expect(input.description).toMatch(
      /\n\nThis is a test of the reporter, started by hand, not a real failure\.$/,
    )
  })

  test.each(['search', 'create', 'comment'])(
    'exits 1 when Linear fails the %s with an HTTP error',
    async (kind) => {
      const result = await run({ OPEN_BUG: kind === 'comment' ? OPEN_BUG : '', CURL_FAIL: kind })
      expect(result.code).toBe(1)
      expect(result.stdout).toBe('')
      expect(result.stderr).toContain("Linear's API failed")
    },
  )

  test.each(['search', 'create'])(
    'exits 1 when Linear answers the %s with GraphQL errors',
    async (kind) => {
      const result = await run({ GRAPHQL_ERROR: kind })
      expect(result.code).toBe(1)
      expect(result.stdout).toBe('')
      expect(result.stderr).toContain('Linear refused the request')
      expect(result.stderr).toContain('Forbidden')
    },
  )

  test('exits 1 when Linear refuses the comment', async () => {
    const result = await run({ OPEN_BUG, GRAPHQL_ERROR: 'comment' })
    expect(result.code).toBe(1)
    expect(result.stdout).toBe('')
  })

  test.each([
    ['comment', "Linear didn't add the comment"],
    ['create', "Linear didn't create the Bug"],
  ])('exits 1 when the %s answers without success', async (kind, message) => {
    const result = await run({ OPEN_BUG: kind === 'comment' ? OPEN_BUG : '', NOT_DONE: kind })
    expect(result.code).toBe(1)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain(message)
  })

  test('exits without calling Linear when the key is missing', async () => {
    const result = await run({ LINEAR_API_KEY: '' })
    expect(result.code).not.toBe(0)
    expect(result.stderr).toContain('LINEAR_API_KEY is not set')
    expect(result.requests).toHaveLength(0)
  })
})
