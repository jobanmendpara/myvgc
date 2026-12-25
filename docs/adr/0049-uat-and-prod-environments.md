# 49. Two hosted environments: UAT and prod

Date: 2026-12-19
Status: Accepted. Amends ADR 34 and ADR 43 (what a release deploys to). Amended by ADR 50: what `latest` means, sign-off, a bot Release promoting itself, rollback, backups and Hotfixes.

## Context
ADR 34 and ADR 43 make every merge into `main` release the next patch version, and each release asks Coolify to redeploy `:latest` on the maintainer's hosted install (`deploy.yml`). So a merge that passes CI reaches Users with no step between. CI's checks, including the smoke test against the built image, catch most faults, but two kinds only show on a running install with its own data and config: a migration run against data that looks like prod (ADR 35 keeps the previous release working on the new schema, which is a rule, not a rehearsal), and config that differs between the image's defaults and the host (the image reader's `ANTHROPIC_API_KEY`, the domain, the Superadmin setup command).

The maintainer works alone, so a third stage between UAT and prod would add upkeep without another person to sign off.

## Decision
- **Two hosted environments, UAT and prod.** Each is its own Coolify application with its own Postgres database, domain, secrets and `ANTHROPIC_API_KEY`. Development stays on the maintainer's machine (`pnpm dev`, `pnpm preview`) and CI stays as it is; neither is a hosted environment. There is no staging stage and no per-PR preview environment.
- **One image, promoted.** A release publishes the image once. UAT runs it first, and prod runs the same tag afterwards: the image is never rebuilt for prod, so what UAT ran is what prod runs.
- **A release deploys to UAT by itself.** `deploy.yml` redeploys UAT after each release, as it does today for the hosted install, and waits for the result and the Hosted version check as it does now.
- **Prod is deployed by hand.** The maintainer deploys a chosen Release version to prod once it has run on UAT, by a manually started workflow that takes the version (`0.3.8`) and pins prod's image tag to it. Prod no longer follows `:latest`. A failed prod deploy leaves the old container running (ADR 35).
- **UAT data is not prod data.** UAT has its own database, seeded or loaded with data that is scrubbed of real Users' details. Nothing shares a database or a secret between the two.
- **Self-hosters are unaffected.** `:latest` and pinning `MYVGC_VERSION` work as ADR 43 says; this ADR governs only the maintainer's hosted install.

## Consequences
- A release reaches Users later than before: after the maintainer promotes it, not on merge. The cost is a deliberate step per release, and Data bumps (ADR 34), which used to reach Users within about a day by themselves, now wait for it. If that proves too slow, a later ADR can auto-promote a release that has been healthy on UAT for a set time.
- Migrations get a real rehearsal on UAT before they touch prod's database. ADR 35's rule still applies, because prod's previous container still overlaps the new one during its own deploy.
- UAT and prod can drift in config. Their environment variables are listed in `.env.example` (ADR 15), and a variable added there must be set on both.
- Two Coolify applications and two databases cost more to run and back up than one. Backups matter on prod only.
- `deploy.yml` and the new promote workflow are under `.github/`, a risky path, so the change needs the maintainer's `approved` label.
- A release whose deploy to UAT fails still opens or comments on the failure's Orbit task through `report-failure.yml`, and cannot be promoted until a later release is healthy there.

## Settled
- **One server, two Coolify applications.** UAT and prod are two applications in the Coolify project `MyVGC` (environments `uat` and `prod`), both on the same Coolify server, each with its own Postgres database. A host outage takes both down, which a solo project accepts; prod moves to its own server by a later ADR if that stops being true. Real UUIDs stay out of the repo. Deploys read these settings, set as GitHub repository variables unless noted:
  - `COOLIFY_URL` (variable) and `COOLIFY_TOKEN` (secret): the one Coolify panel and token, shared by both environments.
  - `COOLIFY_APP_UUID_UAT` and `COOLIFY_APP_UUID_PROD` (variables): the two applications. They replace today's `COOLIFY_APP_UUID`.
  - `MYVGC_URL_UAT` and `MYVGC_URL_PROD` (variables): each environment's public address, for the Hosted version check. They replace `MYVGC_URL`.
  - Each application's own environment variables (`APP_URL`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `ALLOW_SIGNUPS`, `ANTHROPIC_API_KEY`) are set in Coolify, with different values per environment.
- **UAT has a fixed seed.** UAT's database is filled from a committed seed built on the one `pnpm preview` uses, loaded on demand, never from prod. No real User's details can reach UAT, so there is nothing to scrub. The cost is a weaker migration rehearsal, since the seed is small and tidy; if a migration ever passes UAT and fails on prod's data, a later ADR can add a scrubbed copy.
- **The promote workflow is `Promote`** (since 2026-12-25 named "Promote UAT version to PROD", and the deploy workflow "Deploy UAT") (`.github/workflows/promote.yml`), started by hand with a Release version (`0.3.8`). It first reads UAT's `/api/health` and fails unless UAT serves that version and reports ok, so prod only gets a version that is running healthy on UAT. It then pins prod's image tag to the version, deploys prod and runs the Hosted version check on prod's address.
