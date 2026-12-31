import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import * as schema from '../src/db/schema'
import type { Database } from '../src/db/types'

// Starting a PGlite costs far more than a test does with it, so test databases are reused: closing
// one puts it back as the migrations left it, for the next test to take. The API's test files share
// a worker's modules (`isolate: false` in vitest.config.ts), and so these databases.

const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url))

/** A migrated database's data directory: loading it is faster than migrating a new database. */
let template: Promise<Blob | File> | undefined
/** Databases that were closed, ready to be taken again. */
const idle: PGlite[] = []
/** How to really shut down each database handed out by `createTestDb`. */
const shutDowns = new WeakMap<PGlite, () => Promise<void>>()

/** Migrates one database and keeps a copy of the rows the migrations themselves add (the calendar)
 * in a schema of their own, to restore them from. */
async function createTemplate(): Promise<Blob | File> {
  const client = new PGlite()
  await migrate(drizzle(client, { schema }), { migrationsFolder })
  await client.exec(`
    create schema as_migrated;
    do $$
    declare name text; filled boolean;
    begin
      for name in select tablename from pg_tables where schemaname = 'public' loop
        execute format('select exists (select from public.%I)', name) into filled;
        if filled then
          execute format('create table as_migrated.%I as table public.%I', name, name);
        end if;
      end loop;
    end $$;
  `)
  const dataDir = await client.dumpDataDir('none')
  await client.close()
  return dataDir
}

/** Empties every table and puts the migrations' own rows back. */
async function reset(client: PGlite): Promise<void> {
  // `replica` leaves foreign keys unchecked, so the rows go back in any order.
  await client.exec(`
    set session_replication_role = replica;
    do $$
    declare name text;
    begin
      execute (
        select format('truncate %s restart identity cascade',
                      string_agg(format('public.%I', tablename), ', '))
        from pg_tables where schemaname = 'public'
      );
      for name in select tablename from pg_tables where schemaname = 'as_migrated' loop
        execute format('insert into public.%I table as_migrated.%I', name, name);
      end loop;
    end $$;
    set session_replication_role = origin;
  `)
}

async function startDatabase(): Promise<PGlite> {
  template ??= createTemplate()
  const client = new PGlite({ loadDataDir: await template })
  await client.waitReady
  shutDowns.set(client, client.close.bind(client))
  client.close = async () => {
    // Closing twice must not hand one database to two tests.
    if (client.closed || idle.includes(client)) return
    await reset(client)
    idle.push(client)
  }
  return client
}

/** An in-process Postgres with the app's migrations applied. Close it when the test is done. */
export async function createTestDb(): Promise<{ db: Database; client: PGlite }> {
  const client = idle.pop() ?? (await startDatabase())
  return { db: drizzle(client, { schema }), client }
}

/** Really shuts a test database down, to test the app when its database does not answer. */
export async function shutDownTestDb(client: PGlite): Promise<void> {
  await shutDowns.get(client)!()
}
