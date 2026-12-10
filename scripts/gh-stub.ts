// Runs a script under .github/scripts that reports to GitHub Issues, with a stub `gh` first on PATH,
// and returns the exit code, what was printed and the `gh` calls made.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll } from 'vitest'

// Saves each call as one JSON line in GH_CALLS, then answers by the call's kind. OPEN_ISSUES is
// what `gh issue list --json` prints, a JSON array (none open when unset). GH_FAIL names a kind
// that fails the way gh does on an HTTP error.
const GH_STUB = `#!/usr/bin/env bash
case "$1 $2" in
  'issue list') kind=list ;;
  'issue create') kind=create ;;
  'issue comment') kind=comment ;;
  *) kind=other ;;
esac
printf '%s\\0' "$@" | jq -Rsc --arg kind "$kind" --arg token "\${GH_TOKEN:-}" \\
  '{ kind: $kind, token: $token, args: (split("\\u0000")[:-1]) }' >>"$GH_CALLS"
if [[ $kind == "\${GH_FAIL:-}" ]]; then
  echo 'gh: Something went wrong (HTTP 500)' >&2
  exit 1
fi
case $kind in
  list) echo "\${OPEN_ISSUES:-[]}" ;;
  create) echo https://github.com/jobanmendpara/myvgc/issues/900 ;;
  comment) echo https://github.com/jobanmendpara/myvgc/issues/800#issuecomment-1 ;;
esac
`

export interface Call {
  kind: 'list' | 'create' | 'comment' | 'other'
  token: string
  args: string[]
}

export interface Run {
  code: number
  stdout: string
  stderr: string
  calls: Call[]
}

/** The value after `flag` in a call's arguments, such as `--title`. */
export function flag(call: Call, name: string): string | undefined {
  const at = call.args.indexOf(name)
  return at === -1 ? undefined : call.args[at + 1]
}

/** Call at the top of a test file: returns a function that runs the script with `env` added. */
export function ghScript(name: string, base: Record<string, string>) {
  const script = join(import.meta.dirname, '..', '.github', 'scripts', name)
  let stub: string
  let runs = 0

  beforeAll(() => {
    stub = mkdtempSync(join(tmpdir(), 'gh-stub-'))
    writeFileSync(join(stub, 'gh'), GH_STUB)
    chmodSync(join(stub, 'gh'), 0o755)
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
            GH_CALLS: calls,
            ...base,
            ...env,
          },
        },
        (error, stdout, stderr) => {
          const made = readFileSync(calls, 'utf8')
            .split('\n')
            .filter(Boolean)
            .map((line) => JSON.parse(line) as Call)
          resolve({ code: error ? Number(error.code) : 0, stdout, stderr, calls: made })
        },
      )
    })
  }
}
