// Tests scripts/run-tests.sh through its command line, with a stub `pnpm` first on PATH and a
// throwaway git repository (with a bare origin) holding a copy of the script. Each case runs the
// script with a 3-second limit and checks its exit code, its output, the log and how long it took.
// Run with `pnpm test:scripts`.
import { execFile, execFileSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, 'run-tests.sh')
const repoRoot = join(import.meta.dirname, '..')
const TIMEOUT = 3
// SECONDS counts whole seconds, and a busy runner starts processes slowly.
const SLACK = 2

// `pnpm` as the script's run calls it: records its arguments in PNPM_CALLS, prints a line and, like
// vitest, a summary, and takes PNPM_SLEEP seconds first. PNPM_FAIL makes it fail the way a failing
// run does. PNPM_KILL_PARENT kills the shell that ran it, as when the run is killed.
const PNPM_STUB = `#!/usr/bin/env bash
echo "$*" >>"$PNPM_CALLS"
echo "stub pnpm ran: $*"
if [[ -n \${PNPM_SLEEP:-} ]]; then /bin/sleep "$PNPM_SLEEP"; fi
if [[ -n \${PNPM_KILL_PARENT:-} ]]; then kill -KILL "$PPID"; /bin/sleep 5; fi
if [[ -n \${PNPM_FAIL:-} ]]; then
  echo ' FAIL  src/thing.test.ts > does the thing'
  echo '      Tests  1 failed | 2 passed (3)'
  exit 1
fi
echo '      Tests  3 passed (3)'
`

let root: string
let stub: string
let count = 0

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'run-tests-'))
  stub = join(root, 'stub')
  mkdirSync(stub)
  writeFileSync(join(stub, 'pnpm'), PNPM_STUB)
  chmodSync(join(stub, 'pnpm'), 0o755)
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

const gitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
}

function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, { cwd, env: gitEnv, encoding: 'utf8', stdio: 'pipe' })
}

function write(cwd: string, path: string, content = 'x\n') {
  mkdirSync(dirname(join(cwd, path)), { recursive: true })
  writeFileSync(join(cwd, path), content)
}

interface Repo {
  dir: string
  origin: string
}

// A clone of a bare origin with `main` pushed (holding the script and a README), on the branch
// `work`.
function makeRepo(): Repo {
  const base = mkdtempSync(join(root, 'repo-'))
  const origin = join(base, 'origin.git')
  const dir = join(base, 'work')
  git(base, 'init', '--bare', '-b', 'main', origin)
  git(base, 'clone', origin, dir)
  git(dir, 'checkout', '-b', 'main')
  mkdirSync(join(dir, 'scripts'))
  copyFileSync(script, join(dir, 'scripts', 'run-tests.sh'))
  chmodSync(join(dir, 'scripts', 'run-tests.sh'), 0o755)
  write(dir, 'README.md')
  git(dir, 'add', '-A')
  git(dir, 'commit', '-m', 'main')
  git(dir, 'push', 'origin', 'main')
  git(dir, 'checkout', '-b', 'work')
  return { dir, origin }
}

interface Run {
  code: number
  output: string
  lastLine: string
  seconds: number
  pnpmCalls: string[]
}

// Runs the script from a repository (a fresh one unless given) with a stub pnpm.
function run(
  args: string[],
  env: Record<string, string> = {},
  repo?: Repo,
  calls = `calls-${count++}`,
): Promise<Run> {
  const dir = (repo ?? makeRepo()).dir
  const callsFile = join(root, calls)
  const started = Date.now()
  return new Promise((resolve) => {
    execFile(
      join(dir, 'scripts', 'run-tests.sh'),
      args,
      {
        cwd: dir,
        env: {
          ...gitEnv,
          PATH: `${stub}:${process.env.PATH}`,
          PNPM_CALLS: callsFile,
          RUN_TESTS_TIMEOUT: String(TIMEOUT),
          RUN_TESTS_INTERVAL: '1',
          TEST_LOG: '',
          ...env,
        },
      },
      (error, stdout, stderr) => {
        const output = stdout + stderr
        resolve({
          code: error ? Number(error.code) : 0,
          output,
          lastLine: output.trimEnd().split('\n').at(-1) ?? '',
          seconds: (Date.now() - started) / 1000,
          pnpmCalls: existsSync(callsFile)
            ? readFileSync(callsFile, 'utf8').split('\n').filter(Boolean)
            : [],
        })
      },
    )
  })
}

const logPath = () => join(root, `${count++}-test.log`)

describe.concurrent('run-tests.sh', { timeout: 30_000 }, () => {
  test('exits 0 once the whole suite passes, and logs everything it printed', async () => {
    const log = logPath()
    const result = await run([log])
    expect(result.code).toBe(0)
    expect(result.pnpmCalls).toEqual(['test'])
    expect(result.lastLine).toBe(`Log: ${log}`)
    expect(readFileSync(log, 'utf8')).toContain('stub pnpm ran: test')
  })

  // The harness moves a foreground command to the background after 180 seconds (DEV-240).
  test('waits up to 170 seconds by default', async () => {
    const result = await run([logPath()], { RUN_TESTS_TIMEOUT: '' })
    expect(result.code).toBe(0)
    expect(result.output).toContain('Waiting up to 170s')
  })

  test('reads the log path from TEST_LOG', async () => {
    const log = logPath()
    const result = await run([], { TEST_LOG: log })
    expect(result.code).toBe(0)
    expect(readFileSync(log, 'utf8')).toContain('stub pnpm ran: test')
  })

  // AC-1
  test('exits 2 by the deadline while the run goes on, and exits 0 on a call after it finishes', async () => {
    const log = logPath()
    const repo = makeRepo()
    const first = await run([log], { PNPM_SLEEP: '5' }, repo, 'ac1-calls')
    expect(first.code).toBe(2)
    expect(first.output).toContain('still running')
    expect(first.output).toContain('Run this script again')
    expect(first.seconds).toBeLessThanOrEqual(TIMEOUT + SLACK)
    // The run wasn't stopped with the call: the log hasn't finished, and it finishes by itself.
    expect(readFileSync(log, 'utf8')).not.toContain('finished with exit status')

    const second = await run([log], {}, repo, 'ac1-calls')
    expect(second.code).toBe(0)
    expect(second.output).toContain('already going')
    expect(second.lastLine).toBe(`Log: ${log}`)
    // The second call waited for the first run instead of starting another.
    expect(second.pnpmCalls).toEqual(['test'])
    expect(readFileSync(log, 'utf8')).toContain('finished with exit status 0')

    // Its result was reported once, so a third call runs the tests afresh.
    const third = await run([log], {}, repo, 'ac1-calls')
    expect(third.code).toBe(0)
    expect(third.pnpmCalls).toEqual(['test', 'test'])
  })

  // AC-2
  test('exits 1 on failing tests, with the full unfiltered output in the log', async () => {
    const log = logPath()
    const result = await run([log], { PNPM_FAIL: '1' })
    expect(result.code).toBe(1)
    expect(result.output).toContain('FAIL  src/thing.test.ts > does the thing')
    const text = readFileSync(log, 'utf8')
    expect(text).toContain('stub pnpm ran: test')
    expect(text).toContain('FAIL  src/thing.test.ts > does the thing')
    expect(text).toContain('Tests  1 failed | 2 passed (3)')
    expect(result.lastLine).toContain(log)
    expect(result.lastLine).toContain('Tests 1 failed | 2 passed (3)')
  })

  // AC-3
  test.each([
    ['no log path', []],
    ['an unknown flag', ['--nope', 'x.log']],
  ])('exits 64 with %s', async (_, args) => {
    const result = await run(args)
    expect(result.code).toBe(64)
    expect(result.output).toContain('usage: scripts/run-tests.sh')
    expect(result.pnpmCalls).toEqual([])
  })

  test('exits 64 on a bad RUN_TESTS_TIMEOUT', async () => {
    const result = await run([logPath()], { RUN_TESTS_TIMEOUT: 'soon' })
    expect(result.code).toBe(64)
  })

  // AC-3
  test('two different log paths never collide', async () => {
    const [a, b] = [logPath(), logPath()]
    const repo = makeRepo()
    const [first, second] = await Promise.all([
      run([a], { PNPM_FAIL: '1' }, repo, 'collide-a'),
      run([b], {}, repo, 'collide-b'),
    ])
    expect(first.code).toBe(1)
    expect(second.code).toBe(0)
    expect(readFileSync(a, 'utf8')).toContain('1 failed')
    expect(readFileSync(b, 'utf8')).not.toContain('1 failed')
    expect(second.lastLine).toBe(`Log: ${b}`)
  })

  describe('--changed', () => {
    // AC-4
    test('says plainly that nothing ran when nothing it can test changed', async () => {
      const repo = makeRepo()
      write(repo.dir, 'docs/notes.md')
      git(repo.dir, 'add', '-A')
      git(repo.dir, 'commit', '-m', 'docs')
      const log = logPath()
      const result = await run(['--changed', log], {}, repo)
      expect(result.code).toBe(0)
      expect(result.output).toContain('Nothing affected, no tests ran.')
      expect(result.pnpmCalls).toEqual([])
      expect(readFileSync(log, 'utf8')).toContain('no tests ran')
    })

    // AC-4
    test.each(['scripts/thing.ts', 'e2e/scripts/thing.ts'])(
      'runs test:scripts when %s changed',
      async (file) => {
        const repo = makeRepo()
        write(repo.dir, file)
        git(repo.dir, 'add', '-A')
        git(repo.dir, 'commit', '-m', 'script')
        const result = await run(['--changed', logPath()], {}, repo)
        expect(result.code).toBe(0)
        expect(result.pnpmCalls).toEqual(['test:scripts'])
        expect(result.output).not.toContain('Nothing affected')
      },
    )

    // AC-5, as far as the script goes: the real selector is checked in the next test.
    test('selects a changed package with its dependents', async () => {
      const repo = makeRepo()
      write(repo.dir, 'packages/core/src/thing.ts')
      write(repo.dir, 'packages/core/src/other.ts')
      git(repo.dir, 'add', '-A')
      git(repo.dir, 'commit', '-m', 'core')
      const result = await run(['--changed', logPath()], {}, repo)
      expect(result.code).toBe(0)
      expect(result.pnpmCalls).toEqual(['--filter ...{packages/core} test'])
    })

    test('selects each changed package once, and test:scripts too', async () => {
      const repo = makeRepo()
      write(repo.dir, 'apps/api/src/a.ts')
      write(repo.dir, 'apps/api/src/b.ts')
      write(repo.dir, 'apps/web/app/c.vue')
      write(repo.dir, 'scripts/d.ts')
      git(repo.dir, 'add', '-A')
      git(repo.dir, 'commit', '-m', 'several')
      const result = await run(['--changed', logPath()], {}, repo)
      expect(result.code).toBe(0)
      expect(result.pnpmCalls).toEqual([
        '--filter ...{apps/api} --filter ...{apps/web} test',
        'test:scripts',
      ])
    })

    // pnpm matches nothing for a filter on a directory that's gone, and exits 0 as if tests passed.
    // The file moves unchanged to apps/api, which git would show as a rename, naming only apps/api.
    test('leaves out a package the change deleted', async () => {
      const repo = makeRepo()
      git(repo.dir, 'checkout', 'main')
      write(repo.dir, 'apps/gone/src/a.ts')
      git(repo.dir, 'add', '-A')
      git(repo.dir, 'commit', '-m', 'gone')
      git(repo.dir, 'push', 'origin', 'main')
      git(repo.dir, 'checkout', '-B', 'work')
      git(repo.dir, 'rm', '-r', '-q', 'apps/gone')
      write(repo.dir, 'apps/api/src/a.ts')
      git(repo.dir, 'add', '-A')
      git(repo.dir, 'commit', '-m', 'delete gone')
      const result = await run(['--changed', logPath()], {}, repo)
      expect(result.code).toBe(0)
      expect(result.output).toContain('apps/gone no longer exists')
      expect(result.pnpmCalls).toEqual(['--filter ...{apps/api} test'])
    })

    test('counts uncommitted and untracked files', async () => {
      const repo = makeRepo()
      write(repo.dir, 'README.md', 'changed\n')
      write(repo.dir, 'apps/api/src/new.ts')
      const result = await run(['--changed', logPath()], {}, repo)
      expect(result.pnpmCalls).toEqual(['--filter ...{apps/api} test'])
    })

    // The merge base keeps main's newer commits out of what this branch changed.
    test('ignores what main changed after the branch was made', async () => {
      const repo = makeRepo()
      const other = join(repo.dir, '..', 'other')
      git(repo.dir, 'clone', repo.origin, other)
      write(other, 'apps/api/src/newer.ts')
      git(other, 'add', '-A')
      git(other, 'commit', '-m', 'newer main')
      git(other, 'push', 'origin', 'HEAD:main')
      write(repo.dir, 'docs/notes.md')
      git(repo.dir, 'add', '-A')
      git(repo.dir, 'commit', '-m', 'docs')
      const result = await run(['--changed', logPath()], {}, repo)
      expect(result.output).toContain('Nothing affected, no tests ran.')
      expect(result.pnpmCalls).toEqual([])
    })

    test.each(['package.json', 'pnpm-lock.yaml', 'tsconfig.base.json'])(
      'says a change to %s needs the whole suite',
      async (file) => {
        const repo = makeRepo()
        write(repo.dir, file)
        git(repo.dir, 'add', '-A')
        git(repo.dir, 'commit', '-m', 'root')
        const result = await run(['--changed', logPath()], {}, repo)
        expect(result.code).toBe(0)
        expect(result.output).toContain('run the whole suite (without --changed)')
        expect(result.output).toContain('Nothing affected, no tests ran.')
      },
    )

    test('exits 2, not 3, when git fetch hangs past the deadline', async () => {
      const repo = makeRepo()
      // A git that never answers, so the fetch hangs (`exec` keeps it a single process, as the real
      // git is).
      const hang = join(root, 'git-hang')
      mkdirSync(hang, { recursive: true })
      writeFileSync(join(hang, 'git'), '#!/usr/bin/env bash\nexec /bin/sleep 60\n')
      chmodSync(join(hang, 'git'), 0o755)
      const result = await run(
        ['--changed', logPath()],
        { PATH: `${hang}:${stub}:${process.env.PATH}` },
        repo,
      )
      expect(result.code).toBe(2)
      expect(result.output).toContain("git fetch didn't answer")
      expect(result.seconds).toBeLessThanOrEqual(TIMEOUT + SLACK)
    })
  })

  // AC-5: what the filter the script passes selects, in this repository.
  test('the filter for packages/core selects api and web with it', () => {
    const output = execFileSync(
      'pnpm',
      ['ls', '-r', '--depth', '-1', '--parseable', '--filter', '...{packages/core}'],
      { cwd: repoRoot, encoding: 'utf8' },
    )
    const dirs = output.split('\n').map((line) => line.replace(`${repoRoot}/`, ''))
    expect(dirs).toEqual(expect.arrayContaining(['packages/core', 'apps/api', 'apps/web']))
  })

  // AC-6
  test('exits 3 when git fetch fails', async () => {
    const repo = makeRepo()
    git(repo.dir, 'remote', 'set-url', 'origin', join(root, 'no-such-origin.git'))
    const result = await run(['--changed', logPath()], {}, repo)
    expect(result.code).toBe(3)
    expect(result.output).toContain('git fetch origin main failed')
    expect(result.pnpmCalls).toEqual([])
  })

  // AC-6: a failing command inside a function, such as the merge base, exits 3, not 1 (failed tests).
  test('exits 3 when there is no merge base with origin/main', async () => {
    const repo = makeRepo()
    // A branch with no history in common with main.
    git(repo.dir, 'checkout', '--orphan', 'lonely')
    git(repo.dir, 'commit', '-m', 'lonely')
    const result = await run(['--changed', logPath()], {}, repo)
    expect(result.code).toBe(3)
    expect(result.pnpmCalls).toEqual([])
  })

  // AC-6
  test('exits 3 when the run dies without a result', async () => {
    const result = await run([logPath()], { PNPM_KILL_PARENT: '1' })
    expect(result.code).toBe(3)
    expect(result.output).toContain('ended without a result')
  })
})
