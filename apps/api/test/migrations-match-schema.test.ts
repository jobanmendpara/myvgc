import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const apiDir = fileURLToPath(new URL('..', import.meta.url))

// ADR 35 drops a column over two releases. The first stops declaring it in schema.ts, so Drizzle's
// `select()` no longer lists it, and the migration comes in the second. Until then the database
// still has it and drizzle-kit would write its drop. Only the drops listed here may be written, each
// with the task that stopped declaring it. The migration that drops one deletes its entry.
const LEFTOVERS = [
  // MYVGC-894: an uploaded Teamsheet is read, not stored (ADR 49). Dropped by MYVGC-879.
  'ALTER TABLE "tournament" DROP CONSTRAINT "tournament_teamsheet_complete"',
  'ALTER TABLE "tournament" DROP COLUMN "teamsheet_key"',
  'ALTER TABLE "tournament" DROP COLUMN "teamsheet_file_name"',
  'ALTER TABLE "tournament" DROP COLUMN "teamsheet_size"',
  'ALTER TABLE "tournament" DROP COLUMN "teamsheet_uploaded_at"',
]

/** The statements of a generated migration, comments dropped and whitespace squeezed. */
function statementsOf(sql: string): string[] {
  return sql
    .replace(/--[^\n]*/g, '')
    .split(';')
    .map((statement) => statement.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

/**
 * What is wrong with a migration drizzle-kit wrote for the current schema.ts: a statement that is
 * not a listed leftover (schema.ts changed with no migration), or a listed leftover it did not
 * write (its migration exists, so the entry must go).
 */
export function leftoverProblems(generatedSql: string, leftovers: string[]) {
  const statements = statementsOf(generatedSql)
  return {
    unlisted: statements.filter((statement) => !leftovers.includes(statement)),
    unused: leftovers.filter((leftover) => !statements.includes(leftover)),
  }
}

describe('leftovers', () => {
  const drop = 'ALTER TABLE "tournament" DROP COLUMN "old"'

  it('accepts a generated drop that is listed', () => {
    expect(leftoverProblems(`${drop};`, [drop])).toEqual({ unlisted: [], unused: [] })
  })

  it('ignores comments, line breaks and the statement breakpoint', () => {
    const sql = `-- a note\nALTER TABLE "tournament"\n  DROP COLUMN "old";--> statement-breakpoint\n`
    expect(leftoverProblems(sql, [drop])).toEqual({ unlisted: [], unused: [] })
  })

  it('rejects a drop that is not listed', () => {
    const other = 'ALTER TABLE "tournament" DROP COLUMN "other"'
    expect(leftoverProblems(`${drop};${other};`, [drop])).toEqual({ unlisted: [other], unused: [] })
  })

  it('rejects a listed leftover that was not written, since its migration exists', () => {
    expect(leftoverProblems('', [drop])).toEqual({ unlisted: [], unused: [drop] })
  })
})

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
      const generatedSql = written
        .filter((name) => name.endsWith('.sql'))
        .map((name) => readFileSync(join(out, name), 'utf8'))
        .join('\n')
      const { unlisted, unused } = leftoverProblems(generatedSql, LEFTOVERS)
      expect(
        unlisted,
        'schema.ts has changes with no migration: run `pnpm --filter @myvgc/api db:generate` and commit the result',
      ).toEqual([])
      expect(
        unused,
        'LEFTOVERS lists a drop that drizzle-kit no longer writes: its migration exists, so delete the entry',
      ).toEqual([])
    } finally {
      rmSync(out, { recursive: true, force: true })
    }
  })
})
