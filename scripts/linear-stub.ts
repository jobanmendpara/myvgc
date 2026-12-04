// Runs a script under .github/scripts that reports to Linear, with a stub `curl` first on PATH that
// answers Linear's GraphQL API, and returns the exit code, what was printed and the requests sent.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll } from 'vitest'

// Saves each request's --data and Authorization header as one JSON line in CURL_CALLS, then answers
// by the request's kind. OPEN_ISSUE is the open issue the search finds (none when unset). CURL_FAIL
// names a kind that fails with HTTP 500 the way `curl --fail-with-body` does; GRAPHQL_ERROR names one
// that answers 200 with GraphQL `errors`; NOT_DONE names a mutation that answers `success: false`.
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
  search) echo "{\\"data\\":{\\"issues\\":{\\"nodes\\":[\${OPEN_ISSUE:-}]}}}" ;;
  comment) echo '{"data":{"commentCreate":{"success":true}}}' ;;
  create) echo '{"data":{"issueCreate":{"success":true,"issue":{"url":"https://linear.app/mendpara/issue/DEV-900"}}}}' ;;
esac
`

export interface Request {
  query: string
  variables: Record<string, unknown>
  auth: string
}

export interface Run {
  code: number
  stdout: string
  stderr: string
  requests: Request[]
}

/** Call at the top of a test file: returns a function that runs the script with `env` added. */
export function linearScript(name: string, base: Record<string, string>) {
  const script = join(import.meta.dirname, '..', '.github', 'scripts', name)
  let stub: string
  let runs = 0

  beforeAll(() => {
    stub = mkdtempSync(join(tmpdir(), 'linear-stub-'))
    writeFileSync(join(stub, 'curl'), CURL_STUB)
    chmodSync(join(stub, 'curl'), 0o755)
  })

  afterAll(() => rmSync(stub, { recursive: true, force: true }))

  return function run(env: Record<string, string> = {}): Promise<Run> {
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
            ...base,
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
}
