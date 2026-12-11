import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const apiDir = fileURLToPath(new URL('..', import.meta.url))

// The other API tests build their database from the migrations, not from schema.ts, so
// nothing else notices when the two disagree.
describe('migrations', () => {
  it('match schema.ts: drizzle-kit generate has nothing new to write', () => {
    const out = mkdtempSync(join(tmpdir(), 'myvgc-drizzle-'))
    try {
      cpSync(join(apiDir, 'drizzle'), out, { recursive: true })
      const before = new Set(readdirSync(out))
      execFileSync(
        process.execPath,
        [
          join(apiDir, 'node_modules/drizzle-kit/bin.cjs'),
          'generate',
          '--dialect',
          'postgresql',
          '--schema',
          './src/db/schema.ts',
          // drizzle-kit reads --out relative to its working directory.
          '--out',
          relative(apiDir, out),
        ],
        { cwd: apiDir, stdio: 'pipe' },
      )
      const written = readdirSync(out).filter((name) => !before.has(name))
      expect(
        written,
        'schema.ts has changes with no migration: run `pnpm --filter @myvgc/api db:generate` and commit the result',
      ).toEqual([])
    } finally {
      rmSync(out, { recursive: true, force: true })
    }
  })
})
