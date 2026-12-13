// Tests scripts/coolify-deploy.sh through its command line, with a stub `curl` (and a `sleep` that
// returns at once) first on PATH. Each case checks the exit code, the output and the calls made to
// Coolify. Run with `pnpm test:scripts`.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, 'coolify-deploy.sh')

// Each trigger (a POST) takes the next line of DEPLOYS (past the last line, it repeats it), written
// as \`status|Retry-After|body\`: it writes the Retry-After line to the -D file if there is a
// value, prints the body and then the status (what -w '%{http_code}' adds), and exits as curl
// does (22 for an HTTP error under --fail-with-body; 7 with status 000 when nothing answered).
// Each status poll takes the next line of STATUSES: \`!\` fails the call, anything else is
// printed as the deployment's status. Past the last line it repeats the last one.
const CURL_STUB = `#!/usr/bin/env bash
echo "$*" >>"$CURL_CALLS"
if [[ " $* " == *" POST "* ]]; then
  headers=
  args=("$@")
  for i in "\${!args[@]}"; do
    [[ \${args[$i]} == -D ]] && headers=\${args[$((i + 1))]}
  done
  n=$(grep -c ' POST ' "$CURL_CALLS")
  line=$(sed -n "\${n}p" <<<"$DEPLOYS")
  [[ -n $line ]] || line=$(tail -n 1 <<<"$DEPLOYS")
  status=\${line%%|*}
  rest=\${line#*|}
  retry=\${rest%%|*}
  body=\${rest#*|}
  if [[ -n $headers ]]; then
    printf 'HTTP/2 %s\\r\\ncontent-type: application/json\\r\\n' "$status" >"$headers"
    [[ -z $retry ]] || printf '%s\\r\\n' "$retry" >>"$headers"
    printf '\\r\\n' >>"$headers"
  fi
  printf '%s%s' "$body" "$status"
  if [[ $status == 000 ]]; then exit 7; fi
  if ((status >= 400)); then exit 22; fi
  exit 0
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

// Logs its argument and returns at once.
const SLEEP_STUB = `#!/usr/bin/env bash
echo "$1" >>"$SLEEP_CALLS"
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
  /** Every call of `sleep` except the poll interval's (set to 0 here), so the retry waits. */
  waits: string[]
}

function run(env: Record<string, string>): Promise<Run> {
  const n = runs++
  const calls = join(stub, `calls-${n}`)
  const sleeps = join(stub, `sleeps-${n}`)
  writeFileSync(calls, '')
  writeFileSync(sleeps, '')
  return new Promise((resolve) => {
    execFile(
      'bash',
      [script],
      {
        env: {
          PATH: `${stub}:${process.env.PATH}`,
          CURL_CALLS: calls,
          SLEEP_CALLS: sleeps,
          COOLIFY_POLL_INTERVAL: '0',
          DEPLOYS: `200||${QUEUED}`,
          STATUSES: 'finished',
          ...env,
        },
      },
      (error, stdout, stderr) => {
        resolve({
          code: error ? Number(error.code) : 0,
          output: stdout + stderr,
          calls: readFileSync(calls, 'utf8').split('\n').filter(Boolean),
          waits: readFileSync(sleeps, 'utf8')
            .split('\n')
            .filter((wait) => wait && wait !== '0'),
        })
      },
    )
  })
}

const triggers = (result: Run) => result.calls.filter((call) => call.includes(' POST '))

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
    const result = await run({ ...SECRETS, DEPLOYS: `200||${reply}` })
    expect(result.code).toBe(1)
    expect(result.output).toContain('Coolify queued no deployment')
    expect(result.output).toContain('Unauthorized to deploy this application.')
    expect(result.calls).toHaveLength(1)
    expect(result.waits).toEqual([])
  })

  test('fails, showing the reply, when Coolify refuses the trigger', async () => {
    const result = await run({
      ...SECRETS,
      DEPLOYS: '404||{"message":"No resources found."}',
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain('Coolify refused the deploy: {"message":"No resources found."}')
    expect(result.calls).toHaveLength(1)
    expect(result.waits).toEqual([])
  })

  test.each(['400', '401', '403', '500'])(
    'fails at once, with no retry, when the trigger answers %s',
    async (status) => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: `${status}|Retry-After: 7|{"message":"No."}`,
      })
      expect(result.code).toBe(1)
      expect(result.output).toContain('Coolify refused the deploy: {"message":"No."}')
      expect(triggers(result)).toHaveLength(1)
      expect(result.waits).toEqual([])
    },
  )

  test('fails at once, with no retry, when Coolify does not answer the trigger (curl 000)', async () => {
    const result = await run({ ...SECRETS, DEPLOYS: '000||' })
    expect(result.code).toBe(1)
    expect(result.output).toContain('::error title=Deploy failed::Coolify refused the deploy')
    expect(triggers(result)).toHaveLength(1)
    expect(result.waits).toEqual([])
  })

  describe('when the deploy queue is full (429)', () => {
    const FULL = '{"message":"Too many deployments queued."}'

    test.each(['1', '17', '120'])(
      'waits the %s seconds Retry-After asks, triggers once more and passes',
      async (seconds) => {
        const result = await run({
          ...SECRETS,
          DEPLOYS: `429|Retry-After: ${seconds}|${FULL}\n200||${QUEUED}`,
          STATUSES: 'in_progress\nfinished',
        })
        expect(result.code).toBe(0)
        expect(result.waits).toEqual([seconds])
        expect(triggers(result)).toHaveLength(2)
        expect(result.calls).toHaveLength(4)
        expect(result.output).toContain('Deployment dep-1: finished')
      },
    )

    test('reads Retry-After in any case', async () => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: `429|retry-after: 9|${FULL}\n200||${QUEUED}`,
      })
      expect(result.code).toBe(0)
      expect(result.waits).toEqual(['9'])
    })

    test('waits 60 seconds when there is no Retry-After', async () => {
      const result = await run({ ...SECRETS, DEPLOYS: `429||${FULL}\n200||${QUEUED}` })
      expect(result.code).toBe(0)
      expect(result.waits).toEqual(['60'])
    })

    test('waits 60 seconds when Retry-After is a date, not seconds', async () => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: `429|Retry-After: Wed, 21 Oct 2026 07:28:00 GMT|${FULL}\n200||${QUEUED}`,
      })
      expect(result.code).toBe(0)
      expect(result.waits).toEqual(['60'])
    })

    test('waits at most 120 seconds', async () => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: `429|Retry-After: 999|${FULL}\n200||${QUEUED}`,
      })
      expect(result.code).toBe(0)
      expect(result.waits).toEqual(['120'])
    })

    test('fails, showing the reply, when the second trigger is refused too', async () => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: `429|Retry-After: 5|${FULL}\n429|Retry-After: 5|{"message":"Still full."}`,
      })
      expect(result.code).toBe(1)
      expect(result.waits).toEqual(['5'])
      expect(triggers(result)).toHaveLength(2)
      expect(result.calls).toHaveLength(2)
      expect(result.output).toContain('::error title=Deploy failed::')
      expect(result.output).toContain('{"message":"Still full."}')
    })

    test('fails with no third trigger when the second refusal is a different one', async () => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: `429|Retry-After: 5|${FULL}\n404||{"message":"No resources found."}`,
      })
      expect(result.code).toBe(1)
      expect(result.waits).toEqual(['5'])
      expect(triggers(result)).toHaveLength(2)
      expect(result.output).toContain('{"message":"No resources found."}')
    })

    test('fails with no second retry when the second reply queues no deployment', async () => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: `429|Retry-After: 5|${FULL}\n200||{"deployments":[{"message":"Unauthorized."}]}`,
      })
      expect(result.code).toBe(1)
      expect(result.waits).toEqual(['5'])
      expect(triggers(result)).toHaveLength(2)
      expect(result.output).toContain('Coolify queued no deployment')
    })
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
