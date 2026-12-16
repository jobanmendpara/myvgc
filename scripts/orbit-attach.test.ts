// Tests scripts/orbit-attach.sh (ADR 48) with the stub Orbit in orbit-stub.ts. Run with
// `pnpm test:scripts`.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { orbitScript } from './orbit-stub.ts'

const attach = orbitScript('scripts/orbit-attach.sh')
const run = (args: string[], options = {}) =>
  attach({}, { tasks: [{ identifier: 'MYVGC-12', title: 'A task' }], ...options }, args)

describe('orbit-attach.sh', () => {
  let folder: string
  let shots: string[]

  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'orbit-attach-'))
    shots = ['phone.png', 'wide; type=a, b.png'].map((name) => join(folder, name))
    shots.forEach((shot, index) => writeFileSync(shot, `image ${index}`))
  })
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  test('uploads each file to the task under its own name', async () => {
    const result = await run(['MYVGC-12', ...shots])
    expect(result.code).toBe(0)
    expect(result.writes.map((write) => write.path)).toEqual([
      '/tasks/MYVGC-12/attachments',
      '/tasks/MYVGC-12/attachments',
    ])
    expect(result.writes[0]!.body).toContain('name="file"; filename="phone.png"')
    expect(result.writes[0]!.body).toContain('image 0')
    expect(result.writes[1]!.body).toContain('filename="wide; type=a, b.png"')
    expect(result.writes[1]!.body).toContain('image 1')
  })

  test('uploads nothing when a file is missing', async () => {
    const result = await run(['MYVGC-12', shots[0]!, join(folder, 'none.png')])
    expect(result.code).toBe(1)
    expect(result.stderr).toContain('No such file')
    expect(result.requests).toHaveLength(0)
  })

  test.each([[[]], [['MYVGC-12']], [['12', 'a.png']], [['MYVGC-12/../..', 'a.png']]])(
    'exits 64 for the arguments %j',
    async (args) => {
      const result = await run(args)
      expect(result.code).toBe(64)
      expect(result.stderr).toContain('usage:')
      expect(result.requests).toHaveLength(0)
    },
  )

  test('exits 1 when Orbit refuses a file', async () => {
    const fail = {
      request: 'POST /tasks/MYVGC-12/attachments',
      status: 413,
      code: 'upload_too_large',
    }
    const result = await run(['MYVGC-12', ...shots], { fail })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain('HTTP 413 upload_too_large')
    expect(result.writes).toHaveLength(1)
  })
})
