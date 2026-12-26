// Tests scripts/coolify-set-image-tag.sh, which pins a Coolify application's image tag for the
// "Promote UAT version to PROD" workflow (ADR 49, ADR 50), through its command line, with a stub `curl` first on PATH. The
// stub keeps the application's tag in a file: a GET answers it, a PATCH saves the tag in its body.
// Run with `pnpm test:scripts`.
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, 'coolify-set-image-tag.sh')

// Logs each call as `METHOD url` and, for a PATCH, the body on the next line. FAIL names the
// method that fails as an HTTP error does (exit 22 under --fail-with-body), and IGNORE=1 makes a
// PATCH answer well without saving the tag.
const CURL_STUB = `#!/usr/bin/env bash
method=GET url=
if [[ " $* " == *" https://ip.example "* ]]; then
  echo 203.0.113.7
  exit 0
fi
args=("$@")
for i in "\${!args[@]}"; do
  [[ \${args[$i]} == -X ]] && method=\${args[$((i + 1))]}
  [[ \${args[$i]} == https://* ]] && url=\${args[$i]}
done
echo "$method $url" >>"$CURL_CALLS"
if [[ $method == "\${UNREACHABLE:-}" ]]; then
  printf '\\n0.000000'
  exit 7
fi
if [[ $method == "\${FAIL:-}" ]]; then
  printf '{"message":"Unauthenticated."}\\n0.05'
  exit 22
fi
if [[ $method == PATCH ]]; then
  for i in "\${!args[@]}"; do
    [[ \${args[$i]} == --data ]] && body=\${args[$((i + 1))]}
  done
  echo "$body" >>"$CURL_CALLS"
  [[ -n \${IGNORE:-} ]] || jq -r .docker_registry_image_tag <<<"$body" >"$TAG_FILE"
  printf '{"uuid":"app-1"}\\n0.05'
  exit 0
fi
jq -nc --arg tag "$(cat "$TAG_FILE")" '{uuid: "app-1", docker_registry_image_tag: $tag}'
echo -n 0.05
`

const SETTINGS = {
  COOLIFY_URL: 'https://coolify.example/',
  COOLIFY_TOKEN: '1|secret',
  COOLIFY_APP_UUID: 'app-1',
  IMAGE_TAG: '0.4.12',
}
const APP = 'https://coolify.example/api/v1/applications/app-1'

let stub: string
let runs = 0

beforeAll(() => {
  stub = mkdtempSync(join(tmpdir(), 'coolify-set-image-tag-'))
  writeFileSync(join(stub, 'curl'), CURL_STUB)
  chmodSync(join(stub, 'curl'), 0o755)
})
afterAll(() => rmSync(stub, { recursive: true, force: true }))

function run(env: Record<string, string>, tag = '0.4.9') {
  const n = runs++
  const calls = join(stub, `calls-${n}`)
  const tagFile = join(stub, `tag-${n}`)
  const outputs = join(stub, `outputs-${n}`)
  writeFileSync(calls, '')
  writeFileSync(tagFile, tag)
  writeFileSync(outputs, '')
  return new Promise<{
    code: number
    output: string
    calls: string[]
    tag: string
    outputs: string
  }>((resolve) => {
    execFile(
      script,
      [],
      {
        env: {
          PATH: `${stub}:${process.env.PATH}`,
          CURL_CALLS: calls,
          TAG_FILE: tagFile,
          GITHUB_OUTPUT: outputs,
          ...env,
        },
      },
      (error, stdout, stderr) =>
        resolve({
          code: error ? Number(error.code) : 0,
          output: stdout + stderr,
          calls: readFileSync(calls, 'utf8').split('\n').filter(Boolean),
          tag: readFileSync(tagFile, 'utf8').trim(),
          outputs: readFileSync(outputs, 'utf8'),
        }),
    )
  })
}

const error = '::error title=Image tag not set::'

describe('coolify-set-image-tag.sh', () => {
  test('saves the new tag, reads it back and gives the old one', async () => {
    const result = await run(SETTINGS)
    expect(result.code).toBe(0)
    expect(result.calls).toEqual([
      `GET ${APP}`,
      `PATCH ${APP}`,
      JSON.stringify({ docker_registry_image_tag: '0.4.12' }),
      `GET ${APP}`,
    ])
    expect(result.tag).toBe('0.4.12')
    expect(result.outputs).toBe('previous=0.4.9\n')
    expect(result.output).toContain('Image tag changed from 0.4.9 to 0.4.12.')
  })

  test('changes nothing when the tag is already set', async () => {
    const result = await run(SETTINGS, '0.4.12')
    expect(result.code).toBe(0)
    expect(result.calls).toEqual([`GET ${APP}`])
    expect(result.outputs).toBe('previous=0.4.12\n')
  })

  test.each(['COOLIFY_URL', 'COOLIFY_TOKEN', 'COOLIFY_APP_UUID', 'IMAGE_TAG'])(
    'fails, asking Coolify nothing, without %s',
    async (name) => {
      const result = await run({ ...SETTINGS, [name]: '' })
      expect(result.code).toBe(1)
      expect(result.output).toContain(`${error}${name} is not set.`)
      expect(result.calls).toEqual([])
    },
  )

  test('fails on a tag Docker wouldn’t accept', async () => {
    const result = await run({ ...SETTINGS, IMAGE_TAG: '0.4.12"; x' })
    expect(result.code).toBe(1)
    expect(result.output).toContain(`is not an image tag.`)
    expect(result.calls).toEqual([])
  })

  test.each([
    ['reading the application', 'GET', "Coolify didn't give the application app-1"],
    ['saving the tag', 'PATCH', 'Coolify refused the image tag 0.4.12'],
  ])('fails when Coolify refuses %s', async (_name, method, message) => {
    const result = await run({ ...SETTINGS, FAIL: method })
    expect(result.code).toBe(1)
    expect(result.output).toContain(`${error}${message}`)
    expect(result.output).toContain('Unauthenticated.')
  })

  test.each(['GET', 'PATCH'])(
    'says it never connected, for another runner to try, when the %s does not',
    async (method) => {
      const result = await run({
        ...SETTINGS,
        UNREACHABLE: method,
        RUNNER_IP_URL: 'https://ip.example',
      })
      expect(result.code).toBe(1)
      expect(result.output).toContain(`${error}Coolify never connected from 203.0.113.7.`)
      expect(result.outputs).toContain('never_connected=true\n')
    },
  )

  test('fails when Coolify answers well but keeps the old tag', async () => {
    const result = await run({ ...SETTINGS, IGNORE: '1' })
    expect(result.code).toBe(1)
    expect(result.output).toContain(
      `${error}Coolify accepted the image tag 0.4.12, but the application's tag is 0.4.9.`,
    )
  })
})
