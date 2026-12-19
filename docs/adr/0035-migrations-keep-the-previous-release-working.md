# 35. Migrations keep the previous release working

Date: 2026-11-30
Status: Accepted (DEV-380). Amends ADR 15. Amended by ADR 50: "a later release" means after a Promotion to Production, not after a merge.

## Context
ADR 15 runs database migrations when the app starts. Each release now redeploys the maintainer's hosted MyVGC on Coolify (map DEV-363; research in `docs/research/coolify-redeploy.md` on the branch `research/coolify-redeploy`, DEV-365). MyVGC runs there as a Docker Image application with rolling updates:
1. The new container starts and migrates the shared database.
2. The old container keeps serving requests, now on the migrated database, until the new one passes its health check.
3. If the new one never becomes healthy, Coolify removes it and the old one keeps running, still on the migrated database.

So the previous release always runs for a while on the new schema, and indefinitely after a failed deploy. Migrations that only add are safe. A drop, a rename or a tighter constraint would break the old container during the overlap. Up to `0017`, one migration would have: `0016` renames the `event_tier` value `grassroots` to `local`, so the previous release, still writing `grassroots`, would have failed until the new container took over.

## Decision
- **A migration only adds or widens.** New tables, new nullable columns, new columns with a default, new indexes, looser constraints and backfills are fine in one release.
- **Anything else is split over two releases.**
  - **Drop** a column or table: the first release stops reading and writing it; a later release drops it.
  - **Rename** a column, table or enum value: the first release adds the new name, writes it and reads either; a later release moves what is left under the old name and drops it. Or keep the old name in the database and rename only in code.
  - **Tighten** (make a column `NOT NULL` without a default, add a unique, check or foreign-key constraint that old writes could break, narrow a type): the first release writes values that pass it and backfills the rest; a later release adds the constraint.
- **Review generated migrations.** `drizzle-kit generate` writes `DROP` and `RENAME` statements without asking. A PR whose migration has one says which earlier release stopped using the old shape. `apps/api/test/migrations-keep-previous-release.test.ts` fails when a migration after `0017` has a breaking statement (a drop, a rename, `SET NOT NULL`, `DROP DEFAULT`, a type change, or a constraint other than a foreign key on a new table) and no SQL comment naming ADR 35, such as `-- ADR 35: v0.4.0 stopped using tournament.old_column`.

## Consequences
- Removing a column or table takes two releases instead of one. The leftover stays in the database, unused, until the second.
- "Stops reading and writing it" means the column is no longer declared in `schema.ts`: Drizzle's `select()` lists every declared column, so a release that still declares it still selects it, and the drop would break that release (MYVGC-894). Until the dropping release, `LEFTOVERS` in `apps/api/test/migrations-match-schema.test.ts` names the drops `drizzle-kit` would write. The test fails on a drop that isn't listed, and on a listed one that is no longer written, so the migration that drops a leftover deletes its entry.
- A failed deploy leaves the old release running on a database one migration ahead. That is safe under this rule, and the next release's migrations still run in order.
- Self-hosters on `compose.yaml` stop the old container before starting the new one, so for them there is no overlap. The rule still holds for them, since the image is the same.
