import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { afterEach, describe, expect, it } from 'vitest'
import * as schema from '../src/db/schema'

// An existing install upgrading to the calendar in the database (ADR 39, migration 0020): its
// Teams and Tournaments keep their Regulations, now checked by foreign keys.

const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url))

/** A copy of the migrations folder holding only those up to `lastTag`, as an older release had. */
function migrationsUpTo(lastTag: string) {
  const folder = mkdtempSync(join(tmpdir(), 'myvgc-migrations-'))
  cpSync(migrationsFolder, folder, { recursive: true })
  const journalPath = join(folder, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] }
  const last = journal.entries.findIndex((entry) => entry.tag === lastTag)
  if (last < 0) throw new Error(`No migration ${lastTag}`)
  journal.entries = journal.entries.slice(0, last + 1)
  writeFileSync(journalPath, JSON.stringify(journal))
  return folder
}

describe('Migrating an existing install to the calendar in the database', () => {
  const cleanUp: (() => Promise<void> | void)[] = []
  afterEach(async () => {
    for (const step of cleanUp.splice(0)) await step()
  })

  /** An install on an older release, with a Team and a Tournament in each given Regulation. */
  async function olderInstall(lastTag: string, regulations: string[]) {
    const folder = migrationsUpTo(lastTag)
    cleanUp.push(() => rmSync(folder, { recursive: true, force: true }))
    const client = new PGlite()
    cleanUp.push(() => client.close())
    const db = drizzle(client, { schema })
    await migrate(db, { migrationsFolder: folder })

    await client.query(
      `insert into "user" (id, name, email) values ('ash', 'Ash', 'ash@example.com')`,
    )
    for (const regulation of regulations) {
      const {
        rows: [team],
      } = await client.query<{ id: string }>(
        `insert into team (owner_id, name, regulation, pokemon)
         values ('ash', $1, $2, '[]') returning id`,
        [`Team ${regulation}`, regulation],
      )
      await client.query(
        `insert into tournament (owner_id, name, start_date, event_tier, regulation, team_id,
           team_name, team_regulation, team_pokemon, team_snapshot_at)
         values ('ash', $1, '2026-10-01', 'local', $2, $3, $1, $2, '[]', now())`,
        [`Cup ${regulation}`, regulation, team!.id],
      )
    }
    return { client, db }
  }

  async function regulationsOf(client: PGlite) {
    const teams = await client.query<{ name: string; regulation: string }>(
      'select name, regulation from team order by name',
    )
    const tournaments = await client.query<{
      name: string
      regulation: string
      team_regulation: string
    }>('select name, regulation, team_regulation from tournament order by name')
    return { teams: teams.rows, tournaments: tournaments.rows }
  }

  it('keeps every Regulation when this release and the one adding M-D upgrade together', async () => {
    const { client, db } = await olderInstall('0018_team_regulation_no_default', [
      'M-A',
      'M-B',
      'M-C',
    ])
    await migrate(db, { migrationsFolder })

    expect(await regulationsOf(client)).toEqual({
      teams: [
        { name: 'Team M-A', regulation: 'M-A' },
        { name: 'Team M-B', regulation: 'M-B' },
        { name: 'Team M-C', regulation: 'M-C' },
      ],
      tournaments: [
        { name: 'Cup M-A', regulation: 'M-A', team_regulation: 'M-A' },
        { name: 'Cup M-B', regulation: 'M-B', team_regulation: 'M-B' },
        { name: 'Cup M-C', regulation: 'M-C', team_regulation: 'M-C' },
      ],
    })
    const types = await client.query(
      `select 1 from pg_type where typname = 'regulation' and typtype = 'e'`,
    )
    expect(types.rows).toHaveLength(0)
  })

  it('keeps M-D, and lets the previous release go on writing the Regulations it knows', async () => {
    const { client, db } = await olderInstall('0019_regulation_m_d', ['M-C', 'M-D'])
    await migrate(db, { migrationsFolder })

    expect((await regulationsOf(client)).teams).toEqual([
      { name: 'Team M-C', regulation: 'M-C' },
      { name: 'Team M-D', regulation: 'M-D' },
    ])
    // The previous release's insert, as Drizzle writes it: a plain parameter, no enum cast.
    await client.query(
      `insert into team (owner_id, name, regulation, pokemon) values ('ash', 'Sun', $1, '[]')`,
      ['M-D'],
    )
    await expect(
      client.query(
        `insert into team (owner_id, name, regulation, pokemon) values ('ash', 'Moon', $1, '[]')`,
        ['M-Z'],
      ),
    ).rejects.toThrow(/foreign key/)
  })
})
