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
// as `status|header|body` by `deploy()`: it writes the extra header line, if any, to the -D file,
// prints the body and then, on a new line, CONNECT (the seconds it took to connect) and the status
// (what -w adds), and exits as curl does (22 for an HTTP error under --fail-with-body; 7 with status
// 000 when nothing answered). The lookup of the runner's IP, at RUNNER_IP_URL, answers 203.0.113.7.
// Each status poll takes the next line of STATUSES: `!` fails the call, anything else is
// printed as the deployment's status. Past the last line it repeats the last one.
const CURL_STUB = `#!/usr/bin/env bash
echo "$*" >>"$CURL_CALLS"
if [[ " $* " == *" https://ip.example "* ]]; then
  echo 203.0.113.7
  exit 0
fi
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
  header=\${rest%%|*}
  body=\${rest#*|}
  if [[ -n $headers ]]; then
    printf 'HTTP/2 %s\\r\\ncontent-type: application/json\\r\\n' "$status" >"$headers"
    [[ -z $header ]] || printf '%s\\r\\n' "$header" >>"$headers"
    printf '\\r\\n' >>"$headers"
  fi
  printf '%s\\n%s %s' "$body" "\${CONNECT:-0.05}" "$status"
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

const FULL = '{"message":"Too many deployments queued."}'

/** One trigger's reply, as a line of DEPLOYS: its status, body and an extra header line. */
function deploy(status: string, body = '', header = '') {
  return `${status}|${header}|${body}`
}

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
  /** Every call of `sleep`, in order: the retry's wait, then the poll interval's (0 here). */
  sleeps: string[]
  /** The seconds of each "trying again in N seconds" line the script printed. */
  waits: string[]
  /** What the script wrote to GITHUB_OUTPUT. */
  outputs: string
}

function run(env: Record<string, string>): Promise<Run> {
  const n = runs++
  const calls = join(stub, `calls-${n}`)
  const sleeps = join(stub, `sleeps-${n}`)
  const outputs = join(stub, `outputs-${n}`)
  writeFileSync(outputs, '')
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
          GITHUB_OUTPUT: outputs,
          COOLIFY_POLL_INTERVAL: '0',
          RUNNER_IP_URL: 'https://ip.example',
          DEPLOYS: deploy('200', QUEUED),
          STATUSES: 'finished',
          ...env,
        },
      },
      (error, stdout, stderr) => {
        const output = stdout + stderr
        resolve({
          code: error ? Number(error.code) : 0,
          output,
          calls: readFileSync(calls, 'utf8').split('\n').filter(Boolean),
          sleeps: readFileSync(sleeps, 'utf8').split('\n').filter(Boolean),
          waits: [...output.matchAll(/trying again in (\S+) seconds/g)].map((match) => match[1]!),
          outputs: readFileSync(outputs, 'utf8').trim(),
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
      expect(result.output).toContain('COOLIFY_APP_UUID_UAT')
      expect(result.calls).toEqual([])
      expect(result.outputs).toBe('')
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
    expect(result.outputs).toBe('deployed=true')
  })

  test('passes outside a workflow, where there is no GITHUB_OUTPUT', async () => {
    const result = await run({ ...SECRETS, GITHUB_OUTPUT: '' })
    expect(result.code).toBe(0)
    expect(result.output).not.toContain('No such file')
  })

  test.each(['failed', 'cancelled-by-user', 'skipped'])(
    'fails when the deployment ends %s',
    async (status) => {
      const result = await run({ ...SECRETS, STATUSES: `in_progress\n${status}` })
      expect(result.code).toBe(1)
      expect(result.output).toContain(
        `::error title=Deploy failed::Deployment dep-1 ended ${status}.`,
      )
      expect(result.outputs).toBe('deployed=true')
    },
  )

  test('fails when a 200 reply carries no deployment_uuid', async () => {
    const reply = JSON.stringify({
      deployments: [
        { message: 'Unauthorized to deploy this application.', resource_uuid: 'app-1' },
      ],
    })
    const result = await run({ ...SECRETS, DEPLOYS: deploy('200', reply) })
    expect(result.code).toBe(1)
    expect(result.output).toContain('Coolify queued no deployment')
    expect(result.output).toContain('Unauthorized to deploy this application.')
    expect(result.outputs).toBe('')
    expect(result.calls).toHaveLength(1)
    expect(result.waits).toEqual([])
  })

  test('fails, showing the reply, when Coolify refuses the trigger', async () => {
    const result = await run({
      ...SECRETS,
      DEPLOYS: deploy('404', '{"message":"No resources found."}'),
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
        DEPLOYS: deploy(status, '{"message":"No."}', 'Retry-After: 7'),
      })
      expect(result.code).toBe(1)
      expect(result.output).toContain('Coolify refused the deploy: {"message":"No."}')
      expect(triggers(result)).toHaveLength(1)
      expect(result.waits).toEqual([])
    },
  )

  test('fails at once, with no retry, when Coolify does not answer the trigger (curl 000)', async () => {
    const result = await run({ ...SECRETS, DEPLOYS: deploy('000') })
    expect(result.code).toBe(1)
    expect(result.output).toContain('::error title=Deploy failed::Coolify refused the deploy')
    expect(triggers(result)).toHaveLength(1)
    expect(result.waits).toEqual([])
  })

  test("names the runner's IP when it never connected to Coolify", async () => {
    const result = await run({ ...SECRETS, DEPLOYS: deploy('000'), CONNECT: '0.000000' })
    expect(result.code).toBe(1)
    expect(result.output).toContain(
      "Coolify didn't answer the deploy request: never connected from 203.0.113.7.",
    )
    expect(triggers(result)).toHaveLength(1)
    expect(result.outputs).toBe('never_connected=true')
  })

  test('says nothing of never connecting when Coolify connected but sent no reply', async () => {
    const result = await run({ ...SECRETS, DEPLOYS: deploy('000'), CONNECT: '0.042' })
    expect(result.code).toBe(1)
    expect(result.outputs).toBe('')
  })

  describe('when the deploy queue is full (429)', () => {
    /** DEPLOYS for a 429 with this extra header line, then a queued deployment. */
    const fullThenQueued = (header = '') =>
      [deploy('429', FULL, header), deploy('200', QUEUED)].join('\n')

    test.each(['0', '1', '17', '120'])(
      'waits the %s seconds Retry-After asks, triggers once more and passes',
      async (seconds) => {
        const result = await run({
          ...SECRETS,
          DEPLOYS: fullThenQueued(`Retry-After: ${seconds}`),
          STATUSES: 'in_progress\nfinished',
        })
        expect(result.code).toBe(0)
        expect(result.waits).toEqual([seconds])
        expect(result.sleeps[0]).toBe(seconds)
        expect(triggers(result)).toHaveLength(2)
        expect(result.calls).toHaveLength(4)
        expect(result.output).toContain('Deployment dep-1: finished')
      },
    )

    test('reads Retry-After in any case', async () => {
      const result = await run({ ...SECRETS, DEPLOYS: fullThenQueued('retry-after: 9') })
      expect(result.code).toBe(0)
      expect(result.waits).toEqual(['9'])
    })

    test('waits 60 seconds when there is no Retry-After', async () => {
      const result = await run({ ...SECRETS, DEPLOYS: fullThenQueued() })
      expect(result.code).toBe(0)
      expect(result.waits).toEqual(['60'])
    })

    test('waits 60 seconds when Retry-After is a date, not seconds', async () => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: fullThenQueued('Retry-After: Wed, 21 Oct 2026 07:28:00 GMT'),
      })
      expect(result.code).toBe(0)
      expect(result.waits).toEqual(['60'])
    })

    test.each(['999', '1000000', '99999999999999999999999'])(
      'waits at most 120 seconds when Retry-After asks %s',
      async (seconds) => {
        const result = await run({ ...SECRETS, DEPLOYS: fullThenQueued(`Retry-After: ${seconds}`) })
        expect(result.code).toBe(0)
        expect(result.waits).toEqual(['120'])
      },
    )

    test('reads a Retry-After with leading zeros as seconds', async () => {
      const result = await run({ ...SECRETS, DEPLOYS: fullThenQueued('Retry-After: 0000000042') })
      expect(result.code).toBe(0)
      expect(result.waits).toEqual(['42'])
    })

    test('fails, showing the reply, when the second trigger is refused too', async () => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: [
          deploy('429', FULL, 'Retry-After: 5'),
          deploy('429', '{"message":"Still full."}', 'Retry-After: 5'),
        ].join('\n'),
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
        DEPLOYS: [
          deploy('429', FULL, 'Retry-After: 5'),
          deploy('404', '{"message":"No resources found."}'),
        ].join('\n'),
      })
      expect(result.code).toBe(1)
      expect(result.waits).toEqual(['5'])
      expect(triggers(result)).toHaveLength(2)
      expect(result.output).toContain('{"message":"No resources found."}')
    })

    test('fails with no second retry when the second reply queues no deployment', async () => {
      const result = await run({
        ...SECRETS,
        DEPLOYS: [
          deploy('429', FULL, 'Retry-After: 5'),
          deploy('200', '{"deployments":[{"message":"Unauthorized."}]}'),
        ].join('\n'),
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
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain("didn't finish within 1 seconds (last status: in_progress)")
  })
})
