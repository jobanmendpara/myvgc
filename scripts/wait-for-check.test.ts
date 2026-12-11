// Tests .github/scripts/wait-for-check.sh through its command line, with a stub `gh` first on PATH
// that answers each look at the check with the next line of ANSWERS (the last one repeats; the
// word FAIL makes gh fail). Run with `pnpm test:scripts`.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'wait-for-check.sh')

// Answers like `gh api ... --jq`, after the script's own filter: "missing" or "<status> <conclusion>".
const GH_STUB = `#!/usr/bin/env bash
printf '%s\\n' "$*" >>"$GH_CALLS"
answer=$(head -n 1 "$ANSWERS")
if [[ $(wc -l <"$ANSWERS") -gt 1 ]]; then sed -i.bak 1d "$ANSWERS"; fi
if [[ $answer == FAIL ]]; then echo 'gh: HTTP 502' >&2; exit 1; fi
echo "$answer"
`

let dir: string
let runs = 0
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'wait-for-check-'))
  writeFileSync(join(dir, 'gh'), GH_STUB)
  chmodSync(join(dir, 'gh'), 0o755)
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

function run(answers: string[], env: Record<string, string> = {}) {
  const id = runs++
  const answersFile = join(dir, `answers-${id}`)
  const calls = join(dir, `calls-${id}`)
  writeFileSync(answersFile, answers.join('\n') + '\n')
  writeFileSync(calls, '')
  return new Promise<{ code: number; stdout: string; calls: string[] }>((resolve) => {
    execFile(
      script,
      {
        env: {
          ...process.env,
          PATH: `${dir}:${process.env.PATH}`,
          ANSWERS: answersFile,
          GH_CALLS: calls,
          GH_TOKEN: 'ghs_test',
          REPO: 'jobanmendpara/myvgc',
          SHA: 'abc123',
          POLL_SECONDS: '0',
          TIMEOUT_SECONDS: '0',
          ...env,
        },
      },
      (error, stdout) => {
        resolve({
          code: error ? Number(error.code) : 0,
          stdout,
          calls: readFileSync(calls, 'utf8')
            .split('\n')
            .filter((line) => line.startsWith('api ')),
        })
      },
    )
  })
}

describe.concurrent('wait-for-check.sh', () => {
  test('succeeds when check has passed, asking for that check on that commit', async () => {
    const result = await run(['completed success'])
    expect(result.code).toBe(0)
    expect(result.calls).toHaveLength(1)
    expect(result.calls[0]).toContain('repos/jobanmendpara/myvgc/commits/abc123/check-runs')
    expect(result.calls[0]).toContain('check_name=check')
  })

  test('fails when check failed, so nothing is released', async () => {
    const result = await run(['completed failure'])
    expect(result.code).toBe(1)
  })

  test.each(['completed cancelled', 'completed timed_out', 'completed skipped'])(
    'fails when check ended as %s',
    async (answer) => {
      expect((await run([answer])).code).toBe(1)
    },
  )

  test('keeps waiting while check is missing, queued or running, then succeeds', async () => {
    const result = await run(['missing', 'queued ', 'in_progress ', 'completed success'], {
      TIMEOUT_SECONDS: '10',
    })
    expect(result.code).toBe(0)
    expect(result.calls).toHaveLength(4)
  })

  test('retries when gh fails', async () => {
    const result = await run(['FAIL', 'completed success'], { TIMEOUT_SECONDS: '10' })
    expect(result.code).toBe(0)
    expect(result.calls).toHaveLength(2)
  })

  test('exits 2 when check never finishes in time', async () => {
    expect((await run(['in_progress '])).code).toBe(2)
    expect((await run(['missing'])).code).toBe(2)
  })
})
