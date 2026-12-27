import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const drizzleDir = fileURLToPath(new URL('../drizzle', import.meta.url))

// ADR 35: the previous release keeps serving on the migrated database during a rolling update, so
// a migration only adds or widens. Migrations up to this number were written before the rule had a
// check, including 0016, which renames the `event_tier` value `grassroots` to `local`.
const LAST_UNCHECKED_MIGRATION = 17

// ADR 51: from here the note names the Release that stopped using the old shape. The upgrade smoke
// test compares it with what Production runs, which needs GitHub, so this test doesn't.
const LAST_UNVERSIONED_MIGRATION = 21

// What drizzle-kit writes for a change the previous release could trip over.
const BREAKING: Array<[label: string, pattern: RegExp]> = [
  ['DROP TABLE', /\bDROP\s+TABLE\b/i],
  ['DROP COLUMN', /\bDROP\s+COLUMN\b/i],
  ['RENAME', /\bRENAME\b/i],
  ['SET NOT NULL', /\bSET\s+NOT\s+NULL\b/i],
  ['DROP DEFAULT', /\bDROP\s+DEFAULT\b/i],
  ['ALTER COLUMN … TYPE', /\bALTER\s+COLUMN\b[^;]*?\b(?:SET\s+DATA\s+)?TYPE\b/i],
]

// The note is an SQL comment in the same file, such as
// `-- ADR 35: v0.4.0 stopped using tournament.old_column`.
const NOTE = /^\s*--.*\bADR 35\b/m

function withoutComments(sql: string): string {
  return sql.replace(/--[^\n]*/g, '')
}

function statementsOf(sql: string): string[] {
  return withoutComments(sql)
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean)
}

/** The breaking statements in a migration, by kind. Empty when it only adds or widens. */
function breakingStatements(sql: string): string[] {
  const statements = statementsOf(sql)
  const newTables = new Set(
    statements.flatMap((statement) => {
      const created = /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?("[^"]+"(?:\."[^"]+")?)/i.exec(
        statement,
      )
      return created ? [created[1]] : []
    }),
  )
  const found: string[] = []
  for (const statement of statements) {
    for (const [label, pattern] of BREAKING) {
      if (pattern.test(statement)) found.push(`${label}: ${statement}`)
    }
    if (/\bADD\s+CONSTRAINT\b/i.test(statement)) {
      const table = /^ALTER\s+TABLE\s+(?:ONLY\s+)?("[^"]+"(?:\."[^"]+")?)/i.exec(statement)?.[1]
      const foreignKeyOnNewTable =
        /\bFOREIGN\s+KEY\b/i.test(statement) && table !== undefined && newTables.has(table)
      if (!foreignKeyOnNewTable) found.push(`ADD CONSTRAINT: ${statement}`)
    }
  }
  return found
}

function hasNote(sql: string): boolean {
  return NOTE.test(sql)
}

/** Whether a comment line names a Release, such as `v0.4.0`. */
function namesVersion(sql: string): boolean {
  return /^\s*--.*\bv\d+\.\d+\.\d+/m.test(sql)
}

describe('breakingStatements', () => {
  it('finds each statement ADR 35 says to split over two releases', () => {
    const cases = [
      'ALTER TABLE "tournament" DROP COLUMN "old_column";',
      'DROP TABLE "tournament";',
      'ALTER TABLE "tournament" RENAME COLUMN "a" TO "b";',
      'ALTER TABLE "tournament" RENAME TO "event";',
      `ALTER TYPE "public"."event_tier" RENAME VALUE 'grassroots' TO 'local';`,
      'ALTER TABLE "tournament" ALTER COLUMN "name" SET NOT NULL;',
      'ALTER TABLE "team" ALTER COLUMN "regulation" DROP DEFAULT;',
      'ALTER TABLE "team" ALTER COLUMN "regulation" SET DATA TYPE text;',
      'ALTER TABLE "team" ALTER COLUMN "regulation" TYPE text;',
      'ALTER TABLE "user" ADD CONSTRAINT "user_username_unique" UNIQUE("username");',
      'ALTER TABLE "team" ADD CONSTRAINT "c" CHECK ("name" <> \'\');',
      'ALTER TABLE "team" ADD CONSTRAINT "t_r_fk" FOREIGN KEY ("r") REFERENCES "r"("name");',
    ]
    for (const sql of cases) expect(breakingStatements(sql), sql).toHaveLength(1)
  })

  it('lets a migration add and widen', () => {
    const sql = `
      CREATE TABLE "season" ("id" text PRIMARY KEY NOT NULL);--> statement-breakpoint
      ALTER TABLE "season" ADD CONSTRAINT "season_x_fk" FOREIGN KEY ("id") REFERENCES "x"("id");--> statement-breakpoint
      ALTER TABLE "team" ADD COLUMN "notes" text DEFAULT '' NOT NULL;--> statement-breakpoint
      ALTER TABLE "team" ALTER COLUMN "notes" DROP NOT NULL;--> statement-breakpoint
      CREATE INDEX "i" ON "team" ("notes");--> statement-breakpoint
      ALTER TYPE "public"."regulation" ADD VALUE 'M-D';
    `
    expect(breakingStatements(sql)).toEqual([])
  })

  it('ignores breaking words inside comments', () => {
    expect(breakingStatements('-- never DROP COLUMN here\nSELECT 1;')).toEqual([])
  })

  it('wants a foreign key to an existing table noted', () => {
    const sql = 'ALTER TABLE "team" ADD CONSTRAINT "t_fk" FOREIGN KEY ("r") REFERENCES "r"("name");'
    expect(breakingStatements(sql)).toHaveLength(1)
  })
})

describe('hasNote', () => {
  it('accepts a comment naming ADR 35 and nothing else', () => {
    expect(hasNote('-- ADR 35: v0.4.0 stopped using tournament.old_column\nSELECT 1;')).toBe(true)
    expect(hasNote('SELECT 1; -- unrelated')).toBe(false)
    expect(hasNote(`INSERT INTO "t" VALUES ('ADR 35');`)).toBe(false)
  })
})

describe('namesVersion', () => {
  it('finds a Release in a comment only', () => {
    expect(namesVersion('-- ADR 35: the Release\n-- v0.4.0 stopped using it.')).toBe(true)
    expect(namesVersion('-- ADR 35: the previous release never writes it.')).toBe(false)
    expect(namesVersion(`INSERT INTO "t" VALUES ('v0.4.0');`)).toBe(false)
  })
})

describe('migrations', () => {
  const files = readdirSync(drizzleDir)
    .filter((name) => /^\d{4}_.*\.sql$/.test(name))
    .sort()

  it('reads the migrations folder', () => {
    expect(files.length).toBeGreaterThan(LAST_UNCHECKED_MIGRATION)
  })

  for (const name of files) {
    if (Number(name.slice(0, 4)) <= LAST_UNCHECKED_MIGRATION) continue
    it(`${name} only adds or widens, or says which release stopped using the old shape`, () => {
      const sql = readFileSync(join(drizzleDir, name), 'utf8')
      const breaking = breakingStatements(sql)
      if (breaking.length === 0) return
      expect(
        hasNote(sql),
        `${name} has statements the previous release could trip over (ADR 35):\n  ${breaking.join('\n  ')}\nAdd an SQL comment to the file, such as "-- ADR 35: v0.4.0 stopped using tournament.old_column", or split the change over two releases.`,
      ).toBe(true)
      if (Number(name.slice(0, 4)) <= LAST_UNVERSIONED_MIGRATION) return
      expect(
        namesVersion(sql),
        `${name}'s ADR 35 comment names no Release. Name one Production has run, such as v0.4.0 (ADR 51).`,
      ).toBe(true)
    })
  }
})
