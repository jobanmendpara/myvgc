# 51. The upgrade smoke test checks ADR 35's versions against Production's Deployments records

Date: 2026-12-27
Status: Accepted (MYVGC-902). Amends ADR 50.

## Context
ADR 50 says the `-- ADR 35: …` comment names a version Production has already run, and that `migrations-keep-previous-release.test.ts` checks it "against the tags Production has run". Tags don't record that. Production's GitHub Deployments records do, and `Promote` already trusts them. A committed list would need a PR after every Promotion, each making another Release (ADR 43). Asking GitHub from the unit test would make `pnpm test` need the network.

## Decision
- **The upgrade smoke test compares.** It already runs only for a PR that changes `apps/api/drizzle`, and it is a required check on `main`. Every `vX.Y.Z` in the comments of an added or changed migration with an ADR 35 note must be no newer than the Release Production runs: its newest successful Deployments record, so after a rollback, the older one.
- **The unit test stays offline.** It requires the note to name a version, from migration `0022` on.

## Consequences
- A migration that names a Release not yet on Production fails the PR. After the Promotion, re-run the job.
- The check holds when the PR's job runs. A rollback between then and the Promotion that applies the migration isn't caught.
