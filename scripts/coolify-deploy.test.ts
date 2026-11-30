// Tests scripts/coolify-deploy.sh through its command line, with a stub `curl` (and a `sleep` that
// returns at once) first on PATH. Each case checks the exit code, the output and the calls made to
// Coolify. Run with `pnpm test:scripts`.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, 'coolify-deploy.sh')

// The trigger prints DEPLOY_REPLY and exits DEPLOY_EXIT (curl's 22 is --fail-with-body's HTTP
// error). Each status poll takes the next line of STATUSES: `!` fails the call, anything else is
// printed as the deployment's status. Past the last line it repeats the last one.
const CURL_STUB = `#!/usr/bin/env bash
echo "$*" >>"$CURL_CALLS"
if [[ " $* " == *" POST "* ]]; then
  printf '%s' "$DEPLOY_REPLY"
  exit "\${DEPLOY_EXIT:-0}"
fi
polls=$(grep -vc ' POST ' "$CURL_CALLS")
line=$(sed -n "\${polls}p" <<<"$STATUSES")
[[ -n $line ]] || line=$(tail -n 1 <<<"$STATUSES")
if [[ $line == '!' ]]; then
  printf '{"message":"Server error"}'
  exit 22
fi
printf '{"deployment_uuid":"dep-1","status":"%s"}' "$line"
`

const SLEEP_STUB = `#!/usr/bin/env bash
exit 0
`

const QUEUED = JSON.stringify({
  deployments: [
    {
      message: 'Application myvgc deployment queued.',
      resource_uuid: 'app-1',
      deployment_uuid: 'dep-1',
    },
  ],
})

const SECRETS = {
  COOLIFY_URL: 'https://coolify.example/',
  COOLIFY_TOKEN: '1|secret',
  COOLIFY_APP_UUID: 'app-1',
}

let stub: string
let runs = 0

beforeAll(() => {
  stub = mkdtempSync(join(tmpdir(), 'coolify-deploy-'))
  for (const [name, body] of [
    ['curl', CURL_STUB],
    ['sleep', SLEEP_STUB],
  ] as const) {
    writeFileSync(join(stub, name), body)
    chmodSync(join(stub, name), 0o755)
  }
})

afterAll(() => rmSync(stub, { recursive: true, force: true }))

interface Run {
  code: number
  output: string
  calls: string[]
}

function run(env: Record<string, string>): Promise<Run> {
  const calls = join(stub, `calls-${runs++}`)
  writeFileSync(calls, '')
  return new Promise((resolve) => {
    execFile(
      'bash',
      [script],
      {
        env: {
          PATH: `${stub}:${process.env.PATH}`,
          CURL_CALLS: calls,
          DEPLOY_REPLY: QUEUED,
          STATUSES: 'finished',
          ...env,
        },
      },
      (error, stdout, stderr) => {
        resolve({
          code: error ? Number(error.code) : 0,
          output: stdout + stderr,
          calls: readFileSync(calls, 'utf8').split('\n').filter(Boolean),
        })
      },
    )
  })
}

describe('coolify-deploy.sh', () => {
  test.each(['COOLIFY_URL', 'COOLIFY_TOKEN', 'COOLIFY_APP_UUID'])(
    'skips with a notice when %s is not set',
    async (missing) => {
      const result = await run({ ...SECRETS, [missing]: '' })
      expect(result.code).toBe(0)
      expect(result.output).toContain('::notice title=Deploy skipped::')
      expect(result.calls).toEqual([])
    },
  )

  test('triggers the app with the token, then passes once the deployment is finished', async () => {
    const result = await run({ ...SECRETS, STATUSES: 'queued\nin_progress\nin_progress\nfinished' })
    expect(result.code).toBe(0)
    expect(result.calls[0]).toContain('POST')
    expect(result.calls[0]).toContain('Authorization: Bearer 1|secret')
    expect(result.calls[0]).toContain('https://coolify.example/api/v1/deploy?uuid=app-1')
    expect(result.calls.slice(1)).toHaveLength(4)
    expect(result.calls[1]).toContain('https://coolify.example/api/v1/deployments/dep-1')
    expect(result.output).toContain('Deployment dep-1: in_progress')
    expect(result.output).toContain('Deployment dep-1: finished')
  })

  test.each(['failed', 'cancelled-by-user', 'skipped'])(
    'fails when the deployment ends %s',
    async (status) => {
      const result = await run({ ...SECRETS, STATUSES: `in_progress\n${status}` })
      expect(result.code).toBe(1)
      expect(result.output).toContain(
        `::error title=Deploy failed::Deployment dep-1 ended ${status}.`,
      )
    },
  )

  test('fails when a 200 reply carries no deployment_uuid', async () => {
    const reply = JSON.stringify({
      deployments: [
        { message: 'Unauthorized to deploy this application.', resource_uuid: 'app-1' },
      ],
    })
    const result = await run({ ...SECRETS, DEPLOY_REPLY: reply })
    expect(result.code).toBe(1)
    expect(result.output).toContain('Coolify queued no deployment')
    expect(result.output).toContain('Unauthorized to deploy this application.')
    expect(result.calls).toHaveLength(1)
  })

  test('fails, showing the reply, when Coolify refuses the trigger', async () => {
    const result = await run({
      ...SECRETS,
      DEPLOY_REPLY: '{"message":"No resources found."}',
      DEPLOY_EXIT: '22',
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain('Coolify refused the deploy: {"message":"No resources found."}')
    expect(result.calls).toHaveLength(1)
  })

  test('puts up with a poll that fails now and then', async () => {
    const result = await run({ ...SECRETS, STATUSES: '!\nin_progress\n!\n!\nfinished' })
    expect(result.code).toBe(0)
  })

  test('fails when the poll fails three times in a row', async () => {
    const result = await run({ ...SECRETS, STATUSES: 'in_progress\n!\n!\n!\nfinished' })
    expect(result.code).toBe(1)
    expect(result.output).toContain("Coolify didn't answer for deployment dep-1.")
    expect(result.calls).toHaveLength(5)
  })

  test('fails when the deployment never reaches a final status', async () => {
    const result = await run({
      ...SECRETS,
      STATUSES: 'in_progress',
      COOLIFY_DEPLOY_TIMEOUT: '1',
      COOLIFY_POLL_INTERVAL: '0',
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain("didn't finish within 1 seconds (last status: in_progress)")
  })
})
