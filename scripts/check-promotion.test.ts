// Tests .github/scripts/check-promotion.sh, which decides whether a Release may be promoted to
// Production (ADR 49, ADR 50), through its command line. A stub `gh` answers each API path from
// GH_FIXTURES and applies the script's --jq itself, as `gh` does; a stub `curl` answers UAT's
// /api/health; a stub `sleep` returns at once. Run with `pnpm test:scripts`.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'check-promotion.sh')

// Logs the path asked for. A path missing from GH_FIXTURES fails as a 404 does.
const GH_STUB = `#!/usr/bin/env bash
path= filter= silent=
args=("$@")
for i in "\${!args[@]}"; do
  case \${args[$i]} in
    repos/*) path=\${args[$i]} ;;
    --jq) filter=\${args[$((i + 1))]} ;;
    --silent) silent=1 ;;
  esac
done
echo "$path" >>"$GH_CALLS"
body=$(jq -c --arg path "$path" '.[$path] // empty' <<<"$GH_FIXTURES")
if [[ -z $body ]]; then
  echo 'gh: Not Found (HTTP 404)' >&2
  exit 1
fi
if [[ -n $filter ]]; then jq -r "$filter" <<<"$body"
elif [[ -z $silent ]]; then echo "$body"
fi
`

// Each request takes the next line of ANSWERS (past the last, it repeats it), as \`status|body\`.
// Status 000 stands for nothing answering.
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
  # A body of 'connected' stands for a request that connected and then got no reply.
  if [[ $body == connected ]]; then
    printf 'curl: (28) Operation timed out000'
    exit 28
  fi
  printf 'curl: (7) Failed to connect000'
  exit 7
fi
printf '%s%s' "$body" "$status"
`

const SLEEP_STUB = `#!/usr/bin/env bash
echo "$1" >>"$SLEEP_CALLS"
`

const REPO = 'repos/owner/myvgc'

const health = (version: string | null, status = 'ok') =>
  `200|${JSON.stringify({ status, version })}`

type Fixtures = Record<string, unknown>

/** A Deployments record on an Environment, with its statuses newest first. */
interface Record_ {
  id: number
  version: string
  states: string[]
}

function deployments(environment: string, records: Record_[]): Fixtures {
  const fixtures: Fixtures = {
    [`${REPO}/deployments?environment=${environment}&per_page=${environment === 'UAT' ? 1 : 100}`]:
      (environment === 'UAT' ? records.slice(0, 1) : records).map(({ id, version }) => ({
        id,
        ref: `v${version}`,
      })),
  }
  for (const { id, states } of records) {
    fixtures[`${REPO}/deployments/${id}/statuses?per_page=${environment === 'UAT' ? 1 : 100}`] =
      states.map((state) => ({ state }))
  }
  return fixtures
}

function tags(...versions: string[]): Fixtures {
  return Object.fromEntries(versions.map((v) => [`${REPO}/git/ref/tags/v${v}`, { ref: v }]))
}

function compare(from: string, to: string, status: string, files: string[] = []): Fixtures {
  return {
    [`${REPO}/compare/v${from}...v${to}`]: {
      status,
      files: files.map((filename) => ({ filename })),
    },
  }
}

/** UAT runs 0.4.12 with a successful record; Production has run 0.4.9, before that 0.4.8. */
const UAT_OK = deployments('UAT', [{ id: 50, version: '0.4.12', states: ['success'] }])
const PRODUCTION = deployments('Production', [
  { id: 13, version: '0.4.9', states: ['success'] },
  { id: 12, version: '0.4.9', states: ['failure'] },
  { id: 11, version: '0.4.8', states: ['inactive', 'success'] },
  { id: 10, version: '0.4.5', states: ['inactive', 'success'] },
])
const BASE: Fixtures = {
  ...tags('0.4.5', '0.4.8', '0.4.9', '0.4.12'),
  ...UAT_OK,
  ...PRODUCTION,
  ...compare('0.4.9', '0.4.12', 'ahead', ['apps/web/app/pages/index.vue']),
}

let stub: string
let runs = 0

beforeAll(() => {
  stub = mkdtempSync(join(tmpdir(), 'check-promotion-'))
  for (const [name, body] of [
    ['gh', GH_STUB],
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
  gh: string[]
  curl: string[]
  sleeps: string[]
  outputs: string
}

function run({
  version = '0.4.12',
  fixtures = BASE,
  answers = [health('0.4.12')],
  env = {},
}: {
  version?: string
  fixtures?: Fixtures
  answers?: string[]
  env?: Record<string, string>
} = {}): Promise<Run> {
  const n = runs++
  const files = Object.fromEntries(
    ['gh', 'curl', 'sleeps', 'outputs'].map((name) => {
      const file = join(stub, `${name}-${n}`)
      writeFileSync(file, '')
      return [name, file]
    }),
  ) as Record<'gh' | 'curl' | 'sleeps' | 'outputs', string>
  const lines = (file: string) => readFileSync(file, 'utf8').split('\n').filter(Boolean)
  return new Promise((resolve) => {
    execFile(
      script,
      [],
      {
        env: {
          PATH: `${stub}:${process.env.PATH}`,
          GH_CALLS: files.gh,
          RUNNER_IP_URL: 'https://ip.example',
          CURL_CALLS: files.curl,
          SLEEP_CALLS: files.sleeps,
          GITHUB_OUTPUT: files.outputs,
          GH_FIXTURES: JSON.stringify(fixtures),
          ANSWERS: answers.join('\n'),
          REPO: 'owner/myvgc',
          VERSION: version,
          MYVGC_URL_UAT: 'https://uat.myvgc.example/',
          BACKUP_TAKEN: 'false',
          ...env,
        },
      },
      (error, stdout, stderr) =>
        resolve({
          code: error ? Number(error.code) : 0,
          output: stdout + stderr,
          gh: lines(files.gh),
          curl: lines(files.curl),
          sleeps: lines(files.sleeps),
          outputs: readFileSync(files.outputs, 'utf8'),
        }),
    )
  })
}

const refused = '::error title=Promotion refused::'

describe('check-promotion.sh', () => {
  test('passes the Release UAT runs, healthy and recorded as a success', async () => {
    const result = await run()
    expect(result.code).toBe(0)
    expect(result.outputs).toBe('rollback=false\nproduction=0.4.9\n')
    expect(result.curl).toEqual([expect.stringContaining('https://uat.myvgc.example/api/health')])
    expect(result.output).toContain('UAT serves 0.4.12 and answers ok.')
  })

  test('passes the first Promotion, with nothing on Production', async () => {
    const result = await run({
      fixtures: { ...BASE, ...deployments('Production', []) },
    })
    expect(result.code).toBe(0)
    expect(result.outputs).toBe('rollback=false\nproduction=\n')
    expect(result.output).toContain('its first Promotion')
    expect(result.gh.some((path) => path.includes('/compare/'))).toBe(false)
  })

  test('takes the previous Production Release as a rollback, without asking UAT', async () => {
    const result = await run({ version: '0.4.8' })
    expect(result.code).toBe(0)
    expect(result.outputs).toBe('rollback=true\nproduction=0.4.9\n')
    expect(result.output).toContain('rollback from 0.4.9')
    expect(result.curl).toEqual([])
    expect(result.gh.some((path) => path.includes('environment=UAT'))).toBe(false)
  })

  test('refuses a Release older than the previous Production Release', async () => {
    const result = await run({
      version: '0.4.5',
      fixtures: { ...BASE, ...compare('0.4.9', '0.4.5', 'behind') },
      answers: [health('0.4.5')],
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain(`${refused}0.4.5 is older than 0.4.9`)
    expect(result.curl).toEqual([])
  })

  test.each([
    ['another pre-release', '0.5.0-rc.1', 'is not a Release version'],
    ['a Hotfix with no number', '0.4.9-hotfix', 'is not a Release version'],
    ['a version with a v', 'v0.4.12', 'is not a Release version'],
    ['a version with no tag', '0.4.13', 'There is no tag v0.4.13'],
  ])('refuses %s', async (_name, version, message) => {
    const result = await run({ version })
    expect(result.code).toBe(1)
    expect(result.output).toContain(refused)
    expect(result.output).toContain(message)
  })

  describe('a Hotfix', () => {
    const HOTFIX = '0.4.9-hotfix.1'
    const fixtures = (status: string): Fixtures => ({
      ...BASE,
      ...tags(HOTFIX),
      ...deployments('UAT', [{ id: 53, version: HOTFIX, states: ['success'] }]),
      ...compare('0.4.9', HOTFIX, status, ['apps/web/app/pages/index.vue']),
    })

    test('built on the Release Production runs passes once UAT runs it', async () => {
      const result = await run({
        version: HOTFIX,
        fixtures: fixtures('ahead'),
        answers: [health(HOTFIX)],
      })
      expect(result.code).toBe(0)
      expect(result.outputs).toBe('rollback=false\nproduction=0.4.9\n')
      expect(result.output).toContain(`UAT serves ${HOTFIX} and answers ok.`)
    })

    test.each(['diverged', 'behind'])(
      'not built on the Release Production runs (%s) is refused',
      async (status) => {
        const result = await run({
          version: HOTFIX,
          fixtures: fixtures(status),
          answers: [health(HOTFIX)],
        })
        expect(result.code).toBe(1)
        expect(result.output).toContain(`${refused}The Hotfix ${HOTFIX} isn't built on 0.4.9`)
        expect(result.curl).toEqual([])
      },
    )

    test('UAT doesn’t run is refused', async () => {
      const result = await run({ version: HOTFIX, fixtures: fixtures('ahead') })
      expect(result.code).toBe(1)
      expect(result.output).toContain(`${refused}UAT serves 0.4.12, not ${HOTFIX}.`)
    })

    test('that was the previous Production Release is a rollback', async () => {
      const result = await run({
        version: HOTFIX,
        fixtures: {
          ...BASE,
          ...tags(HOTFIX),
          ...deployments('Production', [
            { id: 21, version: '0.4.12', states: ['success'] },
            { id: 20, version: HOTFIX, states: ['inactive', 'success'] },
          ]),
        },
      })
      expect(result.code).toBe(0)
      expect(result.outputs).toBe('rollback=true\nproduction=0.4.12\n')
    })
  })

  test('refuses a Release UAT doesn’t run now', async () => {
    const result = await run({ answers: [health('0.4.13')] })
    expect(result.code).toBe(1)
    expect(result.output).toContain(`${refused}UAT serves 0.4.13, not 0.4.12.`)
  })

  test('asks UAT again while it doesn’t answer ok, then refuses', async () => {
    const result = await run({ answers: ['000|', health('0.4.12', 'error'), '503|{}'] })
    expect(result.code).toBe(1)
    expect(result.output).toContain(`${refused}UAT didn't answer ok`)
    expect(result.curl).toHaveLength(3)
    expect(result.sleeps).toEqual(['5', '5'])
  })

  test('passes once UAT answers ok on a later try', async () => {
    const result = await run({ answers: ['000|', health('0.4.12')] })
    expect(result.code).toBe(0)
    expect(result.curl).toHaveLength(2)
  })

  test('says it never connected, for another runner to try, when no try connects', async () => {
    const result = await run({ answers: ['000|'] })
    expect(result.code).toBe(1)
    expect(result.curl).toHaveLength(3)
    expect(result.outputs).toBe('never_connected=true\n')
    expect(result.output).toContain('(never connected from 203.0.113.7)')
  })

  test.each([
    ['connected but got no reply', ['000|connected']],
    ['was answered with an error', ['000|', '503|{}', '000|']],
  ])('leaves it to no other runner when a try %s', async (_name, answers) => {
    const result = await run({ answers })
    expect(result.code).toBe(1)
    expect(result.outputs).toBe('')
    expect(result.output).toContain(`${refused}UAT didn't answer ok`)
  })

  test.each([
    [
      'is for another Release',
      deployments('UAT', [{ id: 51, version: '0.4.11', states: ['success'] }]),
      "UAT's newest Deployments record is for 0.4.11, not 0.4.12.",
    ],
    [
      'failed',
      deployments('UAT', [{ id: 51, version: '0.4.12', states: ['failure'] }]),
      "UAT's Deployments record for 0.4.12 is 'failure', not success.",
    ],
    [
      'has no status yet',
      deployments('UAT', [{ id: 51, version: '0.4.12', states: [] }]),
      "is 'none', not success.",
    ],
    [
      'is missing',
      deployments('UAT', []),
      'UAT has no Deployments record, so nothing shows that 0.4.12 passed there.',
    ],
  ])('refuses when UAT’s newest record %s', async (_name, uat, message) => {
    const result = await run({ fixtures: { ...BASE, ...uat } })
    expect(result.code).toBe(1)
    expect(result.output).toContain(refused)
    expect(result.output).toContain(message)
  })

  test('refuses without UAT’s address', async () => {
    const result = await run({ env: { MYVGC_URL_UAT: '' } })
    expect(result.code).toBe(1)
    expect(result.output).toContain(`${refused}The variable MYVGC_URL_UAT`)
  })

  describe('a range that changes a migration', () => {
    const MIGRATION = {
      ...BASE,
      ...compare('0.4.9', '0.4.12', 'ahead', [
        'apps/web/app/pages/index.vue',
        'apps/api/drizzle/0042_add_notes.sql',
      ]),
    }

    test('is refused until a backup was taken', async () => {
      const result = await run({ fixtures: MIGRATION })
      expect(result.code).toBe(1)
      expect(result.output).toContain('apps/api/drizzle/0042_add_notes.sql')
      expect(result.output).toContain(
        `${refused}The Releases from 0.4.9 to 0.4.12 change a migration`,
      )
    })

    test('passes once the run says a backup was taken', async () => {
      const result = await run({ fixtures: MIGRATION, env: { BACKUP_TAKEN: 'true' } })
      expect(result.code).toBe(0)
      expect(result.outputs).toBe('rollback=false\nproduction=0.4.9\n')
    })

    test('includes one with more files than GitHub lists', async () => {
      const many = Array.from({ length: 300 }, (_, i) => `apps/web/file-${i}.ts`)
      const result = await run({
        fixtures: { ...BASE, ...compare('0.4.9', '0.4.12', 'ahead', many) },
      })
      expect(result.code).toBe(1)
      expect(result.output).toContain('more than 300 files changed')
    })
  })

  test('passes the Release Production runs again, without comparing', async () => {
    const result = await run({
      version: '0.4.9',
      fixtures: {
        ...BASE,
        ...deployments('UAT', [{ id: 52, version: '0.4.9', states: ['success'] }]),
      },
      answers: [health('0.4.9')],
    })
    expect(result.code).toBe(0)
    expect(result.output).toContain('Production already runs 0.4.9')
    expect(result.gh.some((path) => path.includes('/compare/'))).toBe(false)
  })

  test('refuses when GitHub doesn’t list Production’s records', async () => {
    const listing = `${REPO}/deployments?environment=Production&per_page=100`
    const fixtures = Object.fromEntries(Object.entries(BASE).filter(([path]) => path !== listing))
    const result = await run({ fixtures })
    expect(result.code).toBe(1)
    expect(result.output).toContain(
      `${refused}GitHub didn't list Production's Deployments records.`,
    )
  })
})
