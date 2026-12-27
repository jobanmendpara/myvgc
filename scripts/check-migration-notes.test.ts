// Tests .github/scripts/check-migration-notes.sh, which checks the versions a PR's migrations name
// against the Release Production runs (ADR 35, ADR 51), through its command line. A stub `gh`
// answers each API path from GH_FIXTURES and applies the script's --jq itself, as `gh` does. Run
// with `pnpm test:scripts`.
import { execFile } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'check-migration-notes.sh')

// A path missing from GH_FIXTURES fails as a 404 does.
const GH_STUB = `#!/usr/bin/env bash
path= filter=
args=("$@")
for i in "\${!args[@]}"; do
  case \${args[$i]} in
    repos/*) path=\${args[$i]} ;;
    --jq) filter=\${args[$((i + 1))]} ;;
  esac
done
body=$(jq -c --arg path "$path" '.[$path] // empty' <<<"$GH_FIXTURES")
if [[ -z $body ]]; then
  echo 'gh: Not Found (HTTP 404)' >&2
  exit 1
fi
jq -r "$filter" <<<"$body"
`

const REPO = 'repos/owner/myvgc'
const MIGRATION = 'apps/api/drizzle/0030_drop.sql'

type Fixtures = Record<string, unknown>

/** Production's Deployments records, newest first, each with its statuses newest first. */
function production(...records: Array<[version: string, states: string[]]>): Fixtures {
  const fixtures: Fixtures = {
    [`${REPO}/deployments?environment=Production&per_page=100`]: records.map(([version], id) => ({
      id,
      ref: `v${version}`,
    })),
  }
  records.forEach(([, states], id) => {
    fixtures[`${REPO}/deployments/${id}/statuses?per_page=100`] = states.map((state) => ({ state }))
  })
  return fixtures
}

function changes(...files: Array<[filename: string, status: string]>): Fixtures {
  return {
    [`${REPO}/pulls/7/files?per_page=100`]: files.map(([filename, status]) => ({
      filename,
      status,
    })),
  }
}

const RUNS_0_4_9 = production(['0.4.9', ['success']])

let stub: string

beforeAll(() => {
  stub = mkdtempSync(join(tmpdir(), 'check-migration-notes-'))
  writeFileSync(join(stub, 'gh'), GH_STUB)
  chmodSync(join(stub, 'gh'), 0o755)
})
afterAll(() => rmSync(stub, { recursive: true, force: true }))

/** Runs the script for PR 7 in a checkout holding `sql` as the migration it adds. */
function run(sql: string, fixtures: Fixtures = {}): Promise<{ code: number; output: string }> {
  const checkout = mkdtempSync(join(stub, 'checkout-'))
  mkdirSync(join(checkout, dirname(MIGRATION)), { recursive: true })
  writeFileSync(join(checkout, MIGRATION), sql)
  const env = {
    ...process.env,
    PATH: `${stub}:${process.env.PATH}`,
    REPO: 'owner/myvgc',
    PR: '7',
    GH_FIXTURES: JSON.stringify({
      ...changes([MIGRATION, 'added']),
      ...RUNS_0_4_9,
      ...fixtures,
    }),
  }
  return new Promise((resolve) => {
    execFile('bash', [script], { cwd: checkout, env }, (error, stdout, stderr) => {
      resolve({ code: error ? Number(error.code) : 0, output: stdout + stderr })
    })
  })
}

const drop = (note: string) => `${note}\nALTER TABLE "team" DROP COLUMN "old";`

describe('check-migration-notes.sh', () => {
  test.each(['v0.4.9', 'v0.4.2', 'v0.3.34'])('passes %s when Production runs 0.4.9', async (v) => {
    const { code, output } = await run(drop(`-- ADR 35: ${v} stopped using team.old.`))
    expect(output).toContain(`names ${v}, and Production runs 0.4.9`)
    expect(code).toBe(0)
  })

  test.each(['v0.4.10', 'v0.5.0', 'v1.0.0'])('fails %s when Production runs 0.4.9', async (v) => {
    const { code, output } = await run(drop(`-- ADR 35: ${v} stopped using team.old.`))
    expect(output).toContain(`names ${v}, but Production runs 0.4.9`)
    expect(code).toBe(1)
  })

  test('reads a version on a later comment line', async () => {
    const { code } = await run(
      drop('-- ADR 35: the Release that stopped using team.old\n-- is v0.4.10.'),
    )
    expect(code).toBe(1)
  })

  test('checks against the Release rolled back to, and skips failed Promotions', async () => {
    const records = production(
      ['0.4.12', ['failure']],
      ['0.4.8', ['success']],
      ['0.4.11', ['inactive', 'success']],
    )
    const { code, output } = await run(drop('-- ADR 35: v0.4.9 stopped using team.old.'), records)
    expect(output).toContain('Production runs 0.4.8')
    expect(code).toBe(1)
  })

  test('counts a Hotfix on Production as the Release it was cut from', async () => {
    const records = production(['0.4.9-hotfix.1', ['success']])
    const { code } = await run(drop('-- ADR 35: v0.4.9 stopped using team.old.'), records)
    expect(code).toBe(0)
  })

  test('refuses a Hotfix as the version named', async () => {
    const { code, output } = await run(drop('-- ADR 35: v0.4.9-hotfix.1 stopped using team.old.'))
    expect(output).toContain('names the Hotfix')
    expect(code).toBe(1)
  })

  test('fails when Production has run nothing', async () => {
    const { code, output } = await run(
      drop('-- ADR 35: v0.4.9 stopped using team.old.'),
      production(),
    )
    expect(output).toContain('no successful Deployments record')
    expect(code).toBe(1)
  })

  test('fails when GitHub refuses a call', async () => {
    const { code, output } = await run(drop('-- ADR 35: v0.4.9 stopped using team.old.'), {
      [`${REPO}/deployments/0/statuses?per_page=100`]: null,
    })
    expect(output).toContain("GitHub didn't give the statuses")
    expect(code).toBe(1)
  })

  test('asks nothing of a migration without an ADR 35 comment', async () => {
    const { code } = await run('-- Ships with v9.9.9.\nSELECT 1;', production())
    expect(code).toBe(0)
  })

  test('leaves a removed migration alone', async () => {
    const { code } = await run(
      drop('-- ADR 35: v9.9.9 stopped using team.old.'),
      changes([MIGRATION, 'removed']),
    )
    expect(code).toBe(0)
  })
})
