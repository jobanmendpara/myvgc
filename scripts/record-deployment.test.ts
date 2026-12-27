// Tests .github/scripts/record-deployment.sh, which writes a GitHub Deployments record for an
// Environment (ADR 50), through its command line, with a stub `gh` first on PATH that keeps each
// call's path and JSON body. Run with `pnpm test:scripts`.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'record-deployment.sh')

// Appends `{path, body}` to GH_CALLS. The call number FAIL_AT fails as `gh api` does; otherwise it
// answers the id of the record made, which is what the script's --jq asks for.
const GH_STUB = `#!/usr/bin/env bash
path=
for arg in "$@"; do [[ $arg == repos/* ]] && path=$arg; done
jq -c --arg path "$path" '{path: $path, body: .}' >>"$GH_CALLS"
if [[ $(wc -l <"$GH_CALLS") == "\${FAIL_AT:-}" ]]; then
  echo 'gh: Resource not accessible by integration (HTTP 403)' >&2
  exit 1
fi
echo 42
`

const DEPLOYED = {
  REPO: 'owner/myvgc',
  ENVIRONMENT: 'UAT',
  SEEN_VERSION: '0.4.9',
  RELEASED_VERSION: '0.4.8',
  RESULT: 'success',
  RUN_URL: 'https://github.example/runs/1',
  ENVIRONMENT_URL: 'https://uat.myvgc.example',
}

let stub: string
let runs = 0

beforeAll(() => {
  stub = mkdtempSync(join(tmpdir(), 'record-deployment-'))
  writeFileSync(join(stub, 'gh'), GH_STUB)
  chmodSync(join(stub, 'gh'), 0o755)
})
afterAll(() => rmSync(stub, { recursive: true, force: true }))

interface Call {
  path: string
  body: Record<string, unknown>
}

function run(env: Record<string, string>) {
  const calls = join(stub, `calls-${runs++}`)
  writeFileSync(calls, '')
  return new Promise<{ code: number; output: string; calls: Call[] }>((resolve) => {
    execFile(
      script,
      [],
      { env: { PATH: `${stub}:${process.env.PATH}`, GH_CALLS: calls, ...env } },
      (error, stdout, stderr) =>
        resolve({
          code: error ? Number(error.code) : 0,
          output: stdout + stderr,
          calls: readFileSync(calls, 'utf8')
            .split('\n')
            .filter(Boolean)
            .map((line) => JSON.parse(line) as Call),
        }),
    )
  })
}

describe('record-deployment.sh', () => {
  test('records the tag of the Release seen on the Environment, then that it succeeded', async () => {
    const result = await run(DEPLOYED)
    expect(result.code).toBe(0)
    expect(result.calls).toEqual([
      {
        path: 'repos/owner/myvgc/deployments',
        body: {
          ref: 'v0.4.9',
          environment: 'UAT',
          description: 'Release 0.4.9',
          // GitHub would otherwise merge main into the tag, or refuse it over its checks.
          auto_merge: false,
          required_contexts: [],
          production_environment: false,
        },
      },
      {
        path: 'repos/owner/myvgc/deployments/42/statuses',
        body: {
          state: 'success',
          log_url: 'https://github.example/runs/1',
          environment_url: 'https://uat.myvgc.example',
        },
      },
    ])
  })

  test.each([
    ['a success', {}, 'Deployed 0.4.9 to UAT'],
    [
      'a failure after the version was seen',
      { RESULT: 'failure' },
      'Deployed 0.4.9 to UAT, but the run failed',
    ],
    ['a failed deploy', { RESULT: 'failure', SEEN_VERSION: '' }, 'Deploying 0.4.8 to UAT failed'],
    [
      'a success whose version nobody saw',
      { SEEN_VERSION: '' },
      "Deployed to UAT, but the version wasn't seen",
    ],
  ])('names the version on the run page after %s', async (_name, env, headline) => {
    const summary = join(stub, `summary-${runs}`)
    const result = await run({ ...DEPLOYED, ...env, GITHUB_STEP_SUMMARY: summary })
    expect(result.output).toContain(`::notice title=Version::${headline}\n`)
    expect(readFileSync(summary, 'utf8')).toBe(`## ${headline}\n`)
  })

  test('marks a record on Production as a production one', async () => {
    const result = await run({ ...DEPLOYED, ENVIRONMENT: 'Production' })
    expect(result.code).toBe(0)
    expect(result.calls[0]?.body).toMatchObject({
      environment: 'Production',
      production_environment: true,
    })
  })

  test('records a deploy that failed as a failure of the version released', async () => {
    const result = await run({ ...DEPLOYED, RESULT: 'failure', SEEN_VERSION: '' })
    expect(result.code).toBe(0)
    expect(result.calls[0]?.body.ref).toBe('v0.4.8')
    expect(result.calls[1]?.body.state).toBe('failure')
  })

  test('leaves the address out when it is not known', async () => {
    const result = await run({ ...DEPLOYED, ENVIRONMENT_URL: '' })
    expect(result.code).toBe(0)
    expect(result.calls[1]?.body).not.toHaveProperty('environment_url')
  })

  test.each([
    ['a success whose version nobody saw', { SEEN_VERSION: '' }],
    [
      'a failure with no version seen or released',
      { RESULT: 'failure', SEEN_VERSION: '', RELEASED_VERSION: '' },
    ],
  ])('records nothing, with a warning, for %s', async (_name, env) => {
    const result = await run({ ...DEPLOYED, ...env })
    expect(result.code).toBe(0)
    expect(result.output).toContain('::warning title=Deployment not recorded::')
    expect(result.calls).toEqual([])
  })

  test.each(['1', '2'])('fails, saying so, when GitHub refuses call %s', async (call) => {
    const result = await run({ ...DEPLOYED, FAIL_AT: call })
    expect(result.code).toBe(1)
    expect(result.output).toContain('::error title=Deployment not recorded::')
    expect(result.calls).toHaveLength(Number(call))
  })
})
