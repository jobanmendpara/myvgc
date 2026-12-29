# Restoring a backup

How to restore Production's database from its Coolify backup, and what has been tried. Related to MYVGC-876. Self-hosters restore with the commands in the README.

## Where the backups are

As of 2026-12-26 (`jobanmendpara/myvgc@add3ef3`), UAT's and Production's databases each have a daily scheduled backup in Coolify that keeps 7 copies. Production's are on the server under `/data/coolify/backups/databases/root-team-0/database-<database uuid>/`, one `pg-dump-postgres-<time>-<id>.dmp` (PostgreSQL custom format) per run; the database's Backups page lists them. There is no copy off the server, so losing the server loses the backups too.

## Restore into a new database

Restoring into a new, empty database leaves the damaged one as it is, to go back to or to read from.

1. In Coolify, create a PostgreSQL database with the same image as Production's (`postgres:17-alpine` on 2026-12-26), not public, and start it.
2. Open it, then **Backups**, then **Import backup**. Choose **File**, enter the backup's path on the server, select **Check file**, then start the restore. Leave **Replace objects that already exist** off.
3. Check the restored data (below).
4. Stop the app, set its `DATABASE_URL` to the new database's internal URL, and start it. Check `/api/health` and log in.
5. Give the new database its own backup schedule.

If the app is on an older Release than the backup, roll the app forward first. If the app is newer, its migrations run on start-up.

## Checking a restore

Counts to read with `psql`, without reading anyone's rows:

- `drizzle.__drizzle_migrations` holds one row per file in `apps/api/drizzle` for the Release the backup was taken from.
- `user`, `account`, `team`, `tournament` and `round` have row counts that make sense.
- `pg_constraint` has no row with `convalidated` false.

## Restore test, 2026-12-26

Steps 1 to 3 were tried with the first Production backup (41 KB), through Coolify's API rather than its pages, into a throwaway database in its own project. The import finished with exit code 0. The restored database had 18 tables, 23 migrations (all of `jobanmendpara/myvgc@add3ef3`'s), 20 foreign keys, none unvalidated, 2 Users and 1 Team. Production's rows weren't read to compare. The throwaway project, database and checking container were deleted afterwards.

Not tried: steps 4 and 5, restoring over a database that already has tables, and restoring after losing the server.

Coolify MCP has no way to run a query in a database, so the check ran `psql` from a one-off Compose service (image `postgres:17-alpine`, connected to the Docker network) and read its log. The maintainer's SSH User isn't in the `docker` group, so `docker exec` over SSH doesn't work.

Related: [UAT sign-off checklist](uat-checklist.md) (the "backup taken" step before a Promotion), [shipping flow](shipping-flow.md).
