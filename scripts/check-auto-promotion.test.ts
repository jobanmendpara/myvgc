// Tests .github/scripts/check-auto-promotion.sh, which decides whether a Release may be promoted to
// Production without the maintainer (ADR 50), through its command line against a real repository.
// A stub `gh` answers each API path from GH_FIXTURES and applies the script's --jq itself, as `gh`
// does; a stub `curl` answers UAT's /api/health with UAT_HEALTH. Run with `pnpm test:scripts`.
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const script = join(root, '.github', 'scripts', 'check-auto-promotion.sh')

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

const CURL_STUB = `#!/usr/bin/env bash
[[ -n $UAT_HEALTH ]] || exit 7
printf '%s' "$UAT_HEALTH"
`

const BOT = 'myvgc-data-bump[bot]'
const BOT_EMAIL = `1+${BOT}@users.noreply.github.com`
const REPO = 'repos/owner/myvgc'

let dir: string
let repo: string
let fixtures: Record<string, unknown>

const git = (...args: string[]) =>
  execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim()

function commit(files: string[], email: string) {
  for (const file of files) {
    mkdirSync(join(repo, dirname(file)), { recursive: true })
    writeFileSync(join(repo, file), `${Math.random()}\n`)
    git('add', file)
  }
  git('-c', `user.email=${email}`, 'commit', '--quiet', '--allow-empty', '-m', 'A change')
}

interface Merge {
  branch?: string
  files?: string[]
  /** The author and committer of each commit on the branch. */
  emails?: string[]
  user?: string
  fork?: boolean
}

/** A PR merged into main with a merge commit, as GitHub makes it, and what the API says of it. */
function merge({
  branch = 'data-bump/showdown',
  files = ['packages/core/data/showdown/moves.json'],
  emails = [BOT_EMAIL],
  user = BOT,
  fork = false,
}: Merge = {}) {
  git('checkout', '--quiet', '-B', 'pr', 'main')
  for (const email of emails) commit(files, email)
  git('checkout', '--quiet', 'main')
  git('merge', '--quiet', '--no-ff', '-m', `Merge ${branch}`, 'pr')
  const sha = git('rev-parse', 'HEAD')
  fixtures[`${REPO}/commits/${sha}/pulls`] = [
    {
      merge_commit_sha: sha,
      merged_at: '2026-12-31T00:00:00Z',
      user: { login: user },
      head: { ref: branch, repo: { full_name: fork ? 'other/myvgc' : 'owner/myvgc' } },
      base: { ref: 'main' },
    },
  ]
}

const release = (version: string) => git('tag', `v${version}`)

/** Production's Deployments records, newest first. */
function production(...records: [version: string, state?: string][]) {
  fixtures[`${REPO}/deployments?environment=Production&per_page=100`] = records.map(
    ([version], id) => ({ id, ref: `v${version}` }),
  )
  records.forEach(([, state = 'success'], id) => {
    fixtures[`${REPO}/deployments/${id}/statuses?per_page=100`] = [{ state }]
  })
}

function uat(version: string, state = 'success') {
  fixtures[`${REPO}/deployments?environment=UAT&per_page=1`] = [{ id: 900, ref: `v${version}` }]
  fixtures[`${REPO}/deployments/900/statuses?per_page=1`] = [{ state }]
}

function run(version: string, health = `{"status":"ok","version":"${version}"}`) {
  const output = join(dir, 'output')
  writeFileSync(output, '')
  let stdout: string
  let status = 0
  try {
    stdout = execFileSync(script, {
      cwd: repo,
      encoding: 'utf8',
      stdio: 'pipe',
      env: {
        ...process.env,
        PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
        GH_FIXTURES: JSON.stringify(fixtures),
        UAT_HEALTH: health,
        GITHUB_OUTPUT: output,
        GITHUB_STEP_SUMMARY: '',
        REPO: 'owner/myvgc',
        VERSION: version,
        MYVGC_URL_UAT: 'https://uat.example',
      },
    })
  } catch (error) {
    ;({ stdout, status } = error as { stdout: string; status: number })
  }
  return { status, stdout, output: readFileSync(output, 'utf8').trim() }
}

const promoted = (version: string, health?: string) =>
  expect(run(version, health)).toMatchObject({ status: 0, output: 'eligible=true' })

function waits(version: string, why: string | RegExp, health?: string) {
  const result = run(version, health)
  expect(result).toMatchObject({ status: 0, output: 'eligible=false' })
  expect(result.stdout).toMatch(why)
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'check-auto-promotion-'))
  mkdirSync(join(dir, 'bin'))
  for (const [name, body] of [
    ['gh', GH_STUB],
    ['curl', CURL_STUB],
  ] as const) {
    writeFileSync(join(dir, 'bin', name), body)
    chmodSync(join(dir, 'bin', name), 0o755)
  }
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

// Production runs 0.4.9, and main stands there.
beforeEach(() => {
  repo = join(dir, 'repo')
  rmSync(repo, { recursive: true, force: true })
  execFileSync('git', ['init', '--quiet', '--initial-branch=main', repo])
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'maintainer@example.com')
  git('config', 'commit.gpgsign', 'false')
  git('config', 'tag.gpgsign', 'false')
  commit(['README.md'], 'maintainer@example.com')
  release('0.4.9')
  fixtures = {}
  production(['0.4.9'])
})

describe('check-auto-promotion.sh', () => {
  test('promotes a run of Data bumps and image bumps', () => {
    merge()
    release('0.4.10')
    merge({ branch: 'image-bump/pokeapi', files: ['apps/web/public/sprites/a.png'] })
    release('0.4.11')
    uat('0.4.11')
    promoted('0.4.11')
  })

  test('passes over a merge that changes only the iOS shell, which releases nothing', () => {
    merge({
      branch: 'myvgc-1-shell',
      files: ['ios-shell/README.md', '.github/workflows/ios-shell.yml'],
      emails: ['maintainer@example.com'],
      user: 'maintainer',
    })
    merge()
    release('0.4.10')
    uat('0.4.10')
    promoted('0.4.10')
  })

  test.each([
    ['a branch of a person', { branch: 'myvgc-1-fix' }, /isn't a bump's merge/],
    ['a PR a person opened from the branch', { user: 'maintainer' }, /isn't a bump's merge/],
    ["a fork's branch of the same name", { fork: true }, /isn't a bump's merge/],
    [
      'a bump a person pushed to',
      { emails: [BOT_EMAIL, 'maintainer@example.com'] },
      /holds a commit the bot didn't make/,
    ],
    ['a migration', { files: ['apps/api/drizzle/0001.sql'] }, /a risky path/],
    ['a workflow', { files: ['.github/workflows/ci.yml'] }, /a risky path/],
  ])('waits behind an earlier Release with %s', (_, earlier: Merge, why) => {
    merge(earlier)
    release('0.4.10')
    merge()
    release('0.4.11')
    uat('0.4.11')
    waits('0.4.11', why)
  })

  test('waits behind a commit that shares a Release with a bump, or was never merged', () => {
    commit(['apps/web/app/app.vue'], 'maintainer@example.com')
    merge()
    release('0.4.10')
    uat('0.4.10')
    waits('0.4.10', /isn't a bump's merge/)
  })

  describe('with one bot Release after Production', () => {
    beforeEach(() => {
      merge()
      release('0.4.10')
      uat('0.4.10')
    })

    test('waits when the smoke test on UAT failed', () => {
      uat('0.4.10', 'failure')
      waits('0.4.10', /'failure', not success/)
    })

    test('waits when UAT has a record or a version for another Release', () => {
      waits('0.4.10', /moved on to 0\.4\.11/, '{"version":"0.4.11"}')
      uat('0.4.9')
      waits('0.4.10', /newest Deployments record/)
    })

    test('leaves a UAT it cannot reach to the Promotion', () => {
      promoted('0.4.10', '')
    })

    test('waits before the first Promotion', () => {
      production()
      waits('0.4.10', /run no Release yet/)
    })

    test('waits after a failed Promotion', () => {
      production(['0.4.10', 'failure'], ['0.4.9'])
      waits('0.4.10', /didn't succeed/)
    })

    test('waits after a rollback', () => {
      production(['0.4.9'], ['0.4.12'], ['0.4.9'])
      waits('0.4.10', /rolled back from 0\.4\.12/)
    })

    test('does nothing when Production runs it already', () => {
      production(['0.4.10'], ['0.4.9'])
      waits('0.4.10', /already runs 0\.4\.10/)
    })

    test('never promotes a Hotfix or a new minor version', () => {
      waits('0.4.10-hotfix.1', /never a Hotfix/)
      release('0.5.0')
      waits('0.5.0', /only the maintainer moves/)
    })

    test('fails when GitHub refuses a call', () => {
      delete fixtures[`${REPO}/deployments?environment=UAT&per_page=1`]
      expect(run('0.4.10').status).toBe(1)
    })
  })

  test('has the same risky paths as the gate', () => {
    const paths = (file: string) =>
      [...readFileSync(join(root, file), 'utf8').matchAll(/^\s*(\S+)\) return 0 ;;$/gm)].map(
        (match) => match[1],
      )
    const gate = paths('.github/workflows/risky-change-gate.yml')
    expect(gate).toContain('apps/api/drizzle/*')
    expect(paths('.github/scripts/check-auto-promotion.sh')).toEqual(gate)
  })
})
