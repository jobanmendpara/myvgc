// Tests scripts/check-deployed-version.sh through its command line, with a stub `curl` (and a
// `sleep` that returns at once) first on PATH. It runs the script itself, as the "Deploy UAT" workflow
// does, not `bash <script>`, so every case fails if the script loses its executable bit. Each case checks the exit code, the output and the
// requests made. Run with `pnpm test:scripts`.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, 'check-deployed-version.sh')

// Each request takes the next line of ANSWERS (past the last line, it repeats it), written as
// `status|body` by `answer()`: it prints the body and then the status (what -w '%{http_code}'
// adds). Status 000 stands for nothing answering: curl prints its error and exits 7.
const CURL_STUB = `#!/usr/bin/env bash
if [[ " $* " == *" https://ip.example "* ]]; then
  echo 203.0.113.7
  exit 0
fi
echo "$*" >>"$CURL_CALLS"
n=$(wc -l <"$CURL_CALLS")
line=$(sed -n "\${n}p" <<<"$ANSWERS")
[[ -n $line ]] || line=$(tail -n 1 <<<"$ANSWERS")
status=\${line%%|*}
body=\${line#*|}
if [[ $status == 000 ]]; then
  printf 'curl: (7) Failed to connect000'
  exit 7
fi
printf '%s%s' "$body" "$status"
`

// Logs its argument and returns at once.
const SLEEP_STUB = `#!/usr/bin/env bash
echo "$1" >>"$SLEEP_CALLS"
`

/** One request's reply, as a line of ANSWERS. */
function answer(status: string, body: object | string = '') {
  return `${status}|${typeof body === 'string' ? body : JSON.stringify(body)}`
}

const health = (version: string | null, status = 'ok') => answer('200', { status, version })

const HOSTED = {
  COOLIFY_URL: 'https://coolify.example',
  COOLIFY_TOKEN_SET: 'true',
  COOLIFY_APP_UUID: 'app-1',
  MYVGC_URL: 'https://myvgc.example/',
}

let stub: string
let runs = 0

beforeAll(() => {
  stub = mkdtempSync(join(tmpdir(), 'check-deployed-version-'))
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
  sleeps: string[]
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
      script,
      [],
      {
        env: {
          PATH: `${stub}:${process.env.PATH}`,
          RUNNER_IP_URL: 'https://ip.example',
          CURL_CALLS: calls,
          SLEEP_CALLS: sleeps,
          GITHUB_OUTPUT: outputs,
          // Zero-second waits and a one-second window: the stub `sleep` takes no time, so the
          // script asks again at once until the window ends.
          VERSION_CHECK_TIMEOUT: '1',
          VERSION_CHECK_INTERVAL: '0',
          ...env,
        },
      },
      (error, stdout, stderr) => {
        resolve({
          code: error ? Number(error.code) : 0,
          output: stdout + stderr,
          calls: readFileSync(calls, 'utf8').split('\n').filter(Boolean),
          sleeps: readFileSync(sleeps, 'utf8').split('\n').filter(Boolean),
          outputs: readFileSync(outputs, 'utf8').trim(),
        })
      },
    )
  })
}

describe('check-deployed-version.sh', () => {
  test("names the runner's IP when it never connected", async () => {
    const result = await run({ ...HOSTED, RELEASED_VERSION: '0.4.1', ANSWERS: answer('000') })
    expect(result.code).toBe(1)
    expect(result.output).toContain('(never connected from 203.0.113.7)')
  })

  test.each([
    ['COOLIFY_URL', ''],
    ['COOLIFY_TOKEN_SET', 'false'],
    ['COOLIFY_TOKEN_SET', ''],
    ['COOLIFY_APP_UUID', ''],
  ])('skips with a notice when %s is %j', async (missing, value) => {
    const result = await run({ ...HOSTED, [missing]: value, RELEASED_VERSION: '0.4.1' })
    expect(result.code).toBe(0)
    expect(result.output).toContain('::notice title=Hosted version check skipped::')
    expect(result.calls).toEqual([])
  })

  test('skips with a warning when only MYVGC_URL is not set', async () => {
    const result = await run({ ...HOSTED, MYVGC_URL: '', RELEASED_VERSION: '0.4.1' })
    expect(result.code).toBe(0)
    expect(result.output).toContain('::warning title=Hosted version check skipped::')
    expect(result.output).toContain('MYVGC_URL_UAT')
    expect(result.calls).toEqual([])
  })

  test('passes at once on the released version and logs it', async () => {
    const result = await run({ ...HOSTED, RELEASED_VERSION: '0.4.1', ANSWERS: health('0.4.1') })
    expect(result.code).toBe(0)
    expect(result.output).toContain('MyVGC serves 0.4.1, the version just released')
    expect(result.calls).toHaveLength(1)
    expect(result.calls[0]).toContain('https://myvgc.example/api/health')
  })

  test('keeps asking while the old version serves, and passes when the new one arrives', async () => {
    const result = await run({
      ...HOSTED,
      RELEASED_VERSION: '0.4.1',
      VERSION_CHECK_TIMEOUT: '30',
      VERSION_CHECK_INTERVAL: '1',
      ANSWERS: [health('0.4.0'), health('0.4.0'), health('0.4.1')].join('\n'),
    })
    expect(result.code).toBe(0)
    expect(result.calls).toHaveLength(3)
    expect(result.sleeps).toEqual(['1', '1'])
    expect(result.output).toContain('it serves 0.4.0, not the 0.4.1 just released')
    expect(result.output).toContain('MyVGC serves 0.4.1, the version just released')
  })

  test('fails, naming both versions, when the old version still serves at the end', async () => {
    const result = await run({ ...HOSTED, RELEASED_VERSION: '0.4.1', ANSWERS: health('0.4.0') })
    expect(result.code).toBe(1)
    expect(result.output).toContain('::error title=Hosted version check failed::')
    expect(result.output).toContain('not serving version 0.4.1 after')
    expect(result.outputs).toBe('')
    expect(result.output).toContain('it serves 0.4.0, not the 0.4.1 just released')
    expect(result.calls.length).toBeGreaterThan(1)
  })

  test.each([
    ['an older Release', '0.4.0', '0.4.1'],
    ['a newer Release', '0.4.2', '0.4.1'],
    ['the Release rolled back from', '0.4.14', '0.4.9'],
  ])(
    'fails when it serves %s (%s) and %s was deployed (MYVGC-898)',
    async (_name, served, released) => {
      const result = await run({ ...HOSTED, RELEASED_VERSION: released, ANSWERS: health(served) })
      expect(result.code).toBe(1)
      expect(result.output).toContain(`it serves ${served}, not the ${released} just released`)
      expect(result.output).toContain(`not serving version ${released} after`)
      expect(result.outputs).toBe('')
    },
  )

  test('fails when the host answers 503 until the window ends, showing the body', async () => {
    const result = await run({
      ...HOSTED,
      RELEASED_VERSION: '0.4.1',
      ANSWERS: answer('503', { status: 'error', version: '0.4.1' }),
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain('::error title=Hosted version check failed::')
    expect(result.output).toContain('answered 503: {"status":"error","version":"0.4.1"}')
  })

  test('fails on a 200 with a status other than ok', async () => {
    const result = await run({
      ...HOSTED,
      RELEASED_VERSION: '0.4.1',
      ANSWERS: health('0.4.1', 'error'),
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain("answered status 'error'")
  })

  test.each([
    ['a null version', health(null)],
    ['no version', answer('200', { status: 'ok' })],
    ['an empty version', health('')],
  ])('fails on %s', async (_name, line) => {
    const result = await run({ ...HOSTED, RELEASED_VERSION: '0.4.1', ANSWERS: line })
    expect(result.code).toBe(1)
    expect(result.output).toContain('answered no version')
  })

  test('fails on a reply that is not JSON', async () => {
    const result = await run({
      ...HOSTED,
      RELEASED_VERSION: '0.4.1',
      ANSWERS: answer('200', '<html>Bad gateway</html>'),
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain('<html>Bad gateway</html>')
  })

  test('fails when nothing answers, and passes if the host comes up in time', async () => {
    const down = await run({ ...HOSTED, RELEASED_VERSION: '0.4.1', ANSWERS: answer('000') })
    expect(down.code).toBe(1)
    expect(down.output).toContain("didn't answer")

    const recovering = await run({
      ...HOSTED,
      RELEASED_VERSION: '0.4.1',
      VERSION_CHECK_TIMEOUT: '30',
      VERSION_CHECK_INTERVAL: '1',
      ANSWERS: [
        answer('000'),
        answer('503', { status: 'error', version: null }),
        health('0.4.1'),
      ].join('\n'),
    })
    expect(recovering.code).toBe(0)
    expect(recovering.calls).toHaveLength(3)
  })

  test('run by hand (no RELEASED_VERSION), passes on any version and compares nothing', async () => {
    const result = await run({ ...HOSTED, ANSWERS: health('0.3.2') })
    expect(result.code).toBe(0)
    expect(result.output).toContain('MyVGC serves 0.3.2')
    expect(result.output).toContain('no release to compare')
    expect(result.outputs).toBe('version=0.3.2')
    expect(result.calls).toHaveLength(1)
  })

  test('run by hand, still fails on a 503 or a missing version', async () => {
    const unavailable = await run({
      ...HOSTED,
      ANSWERS: answer('503', { status: 'error', version: null }),
    })
    expect(unavailable.code).toBe(1)
    const untagged = await run({ ...HOSTED, ANSWERS: health(null) })
    expect(untagged.code).toBe(1)
    expect(untagged.output).toContain('a version after')
  })

  test('passes on the Hotfix just released (MYVGC-906)', async () => {
    const result = await run({
      ...HOSTED,
      RELEASED_VERSION: '0.4.7-hotfix.1',
      ANSWERS: health('0.4.7-hotfix.1'),
    })
    expect(result.code).toBe(0)
    expect(result.output).toContain('MyVGC serves 0.4.7-hotfix.1, the version just released')
    expect(result.outputs).toBe('version=0.4.7-hotfix.1')
  })

  test.each([
    ['the Release it was cut from', '0.4.7'],
    ['a newer Release', '0.4.12'],
    ['an earlier Hotfix', '0.4.7-hotfix.1'],
  ])('fails when it serves %s (%s) after a Hotfix was released', async (_name, served) => {
    const result = await run({
      ...HOSTED,
      RELEASED_VERSION: '0.4.7-hotfix.2',
      ANSWERS: health(served),
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain(`it serves ${served}, not the 0.4.7-hotfix.2 just released`)
    expect(result.output).toContain('not serving version 0.4.7-hotfix.2 after')
  })

  test('fails when it serves a Hotfix after a Release was released', async () => {
    const result = await run({
      ...HOSTED,
      RELEASED_VERSION: '0.4.7',
      ANSWERS: health('0.4.7-hotfix.1'),
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain('it serves 0.4.7-hotfix.1, not the 0.4.7 just released')
  })

  test('run by hand, passes on a Hotfix version', async () => {
    const result = await run({ ...HOSTED, ANSWERS: health('0.4.7-hotfix.1') })
    expect(result.code).toBe(0)
    expect(result.outputs).toBe('version=0.4.7-hotfix.1')
  })

  test.each(['0.5.0-rc.1', '0.4.7-hotfix'])(
    'fails, without asking the host, when RELEASED_VERSION is the pre-release %s',
    async (released) => {
      const result = await run({ ...HOSTED, RELEASED_VERSION: released, ANSWERS: health(released) })
      expect(result.code).toBe(1)
      expect(result.output).toContain(`RELEASED_VERSION '${released}' is not a version`)
      expect(result.calls).toEqual([])
    },
  )

  test('fails, without asking the host, when RELEASED_VERSION is not a version', async () => {
    const result = await run({ ...HOSTED, RELEASED_VERSION: 'v0.4.1', ANSWERS: health('0.4.1') })
    expect(result.code).toBe(1)
    expect(result.output).toContain("RELEASED_VERSION 'v0.4.1' is not a version")
    expect(result.calls).toEqual([])
  })
})
