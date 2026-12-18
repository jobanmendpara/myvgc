# Setting up the production site at myvgc.app on Coolify

Checked 2026-12-18 for MyVGC (GitHub issue jobanmendpara/myvgc#897, "Set up the production site at myvgc.app"). It gathers what an implementer needs about hosting, DNS and TLS, Postgres backups and a tested restore, per-site configuration, how a release reaches production, failure reporting and `www.myvgc.app`. Local facts come from this repo at `origin/main` and from the branch `research/coolify-redeploy` (DEV-365, Coolify v4.7.10, checked 2026-11-30, which this note builds on and does not repeat). External facts come from Coolify's docs at coolify.io/docs, Postgres 17's docs and Let's Encrypt's docs, read on the date above. Nothing was run against real infrastructure and no Coolify instance was reachable, so every Coolify behaviour below is from documentation, not from a trial.

## Summary

- **The issue's "dev site" does not exist in the repo.** No file mentions `myvgc.app` or a dev site. What exists is "the maintainer's hosted MyVGC on Coolify" (ADR 35, `deploy.yml`, jobanmendpara/myvgc#635, closed). So "following the choice made for the dev site" means Coolify, Docker Image application, rolling updates, and the hosting is set up by the maintainer by hand. Whether a separate dev install exists beyond that is unknown.
- **The release path to production is already built.** `Deploy` (`.github/workflows/deploy.yml`) follows every Release or Auto-release run that moved `:latest`, calls `scripts/coolify-deploy.sh` (waits for `finished`), then `scripts/check-deployed-version.sh` against `vars.MYVGC_URL/api/health`. `Report a failed release` already lists `Deploy`. So the deploy part of the issue's failure reporting is done; what is left is the Coolify side and its repository variables.
- **A single hosted install means one set of repository variables.** `deploy.yml` reads `COOLIFY_URL`, `COOLIFY_APP_UUID`, `COOLIFY_TOKEN` and `MYVGC_URL`, with no environment name. If a dev site already uses them, production needs a second set, or a workflow change (a `.github/` path, which needs the maintainer's `approved` label).
- **Coolify runs the TLS and the www redirect.** Add `https://myvgc.app` and `https://www.myvgc.app` under the app's Domains, point both DNS records at the server, and set "www redirect" to non-www. Traefik or Caddy gets and renews the Let's Encrypt certificate.
- **Backups: Coolify scheduled backups to S3-compatible storage give logical dumps, which restore through Coolify's Import backup.** They give no point-in-time recovery, which would need WAL archiving (Postgres says a dump cannot serve as its base). The backups also do not cover `/data` uploads unless `S3_BUCKET` is set.
- **Rollback is a manual tag change.** Coolify's docs describe no rollback for Docker Image apps; entering an earlier version tag or digest in General > Docker Registry and redeploying follows from its redeploy behaviour, but the docs don't say so. Rolling back the image cannot roll back the database (ADR 35 is what makes that safe).

## 1. What the repo already says

- **Image.** `ghcr.io/jobanmendpara/myvgc` tagged with each Release version (`0.3.8`, no `v`) and `latest` (ADR 15, ADR 43). Every push to `main` releases the next patch version once CI's `check` passes (ADR 43).
- **Runtime.** `node:24-alpine`, user `node`, port 3000 (`PORT`), `HEALTHCHECK` on `/api/health` (20 s start period). `GET /api/health` is public, runs `select 1`, and answers `{status, version}` with 200, or 503 when the database fails (`apps/api/src/app.ts`). The version is the Release version without `v`, or `null` for an unreleased build.
- **Environment** (`.env.example`, `apps/api/src/config.ts`). Required: `DATABASE_URL`, `BETTER_AUTH_SECRET` (at least 32 characters; refuses the example value), `APP_URL` (the exact address in the browser; log-ins only work from it, and `https://` gives secure cookies). Optional: `ALLOW_SIGNUPS`, `ANTHROPIC_API_KEY` (empty keeps image reading off), `TEAM_READER_MODEL`, `TEAM_READER_DAILY_LIMIT`, `UPLOADS_DIR` (the image sets `/data/uploads`), the `S3_*` group for uploads, `PORT`. `MYVGC_RELEASE_VERSION` is baked into the image. `POSTGRES_*` and `MYVGC_VERSION` belong to `compose.yaml` only.
- **Proxy.** `apps/api/src/auth.ts` reads client addresses from `x-forwarded-for`, so a reverse proxy such as Coolify's is expected.
- **Hosting steps from jobanmendpara/myvgc#635** (maintainer steps): Docker Image app on `:latest`; health check HTTP `/api/health` port 3000 with a start period long enough for migrations; no host port and no fixed container name (either turns rolling updates off); Postgres as a separate Coolify database; persistent storage at `/data`; Coolify API on, IP allowlist open to GitHub runners; token with `deploy` and `read` only; secret `COOLIFY_TOKEN`; variables `COOLIFY_URL`, `COOLIFY_APP_UUID`, `MYVGC_URL`. Its steps 4 to 6 (manual Deploy, an automatic Deploy, a deliberately broken deploy opening a Bug) are the live trial the workflow has never had.
- **Contradictions and gaps in the issue.**
  - The issue says to decide "automatically from `:latest`, or pinning a version tag". The repo's Deploy workflow only works with a mutable tag: it triggers Coolify's redeploy, which pulls whatever the tag names now. Pinning would need the workflow (or a step) to set `docker_registry_image_tag` first (section 5).
  - `docs/wiki/` has no hosting, backup or rollback page. `docs/wiki/shipping-flow.md` lines 154 to 159 describe Deploy only. The done-when asks for a new page there, and `docs/wiki/index.md` should link it.
  - ADR 15 says self-hosters back up with `pg_dump` and the README documents it. Nothing says how the hosted install is backed up, and ADR 35 does not either.
  - The Orbit move comment on jobanmendpara/myvgc#635 says the work is now tracked as MYVGC-635; the task for jobanmendpara/myvgc#897 would have its own MYVGC number, which this research could not look up.

## 2. Domain, DNS and TLS

Source: [Coolify domains](https://coolify.io/docs/knowledge-base/domains), checked 2026-12-18.

- Point the domain at the server first, "ports 80 and 443 must be open inbound". Then Domains > Add domain, a protocol, the hostname, and redeploy. "Use `https://` for automatic TLS": "Traefik or Caddy requests and renews the certificate".
- The page does not name record types. For a server with a public address, an `A` record for `myvgc.app` (and `AAAA` if the server has IPv6) pointing at it is the conventional choice. The apex cannot be a `CNAME` in plain DNS. Not verified from a Coolify page.
- **www:** add both hostnames, make DNS records for both, and set **www redirect** to "Redirect to non-www". Coolify "will not enable Redirect to www unless a `www` URL is present in Domains". The `www` record must also resolve to the server, or the certificate and redirect fail for it.
- **Proxy choice.** The page says "Traefik or Caddy" without saying which is the default on a new server; not verified. The earlier note's `/api/health` rolling-update behaviour does not depend on it.
- **Rate limits** ([Let's Encrypt](https://letsencrypt.org/docs/rate-limits/)): 5 failed validations per hostname per hour (refilling 1 per 12 minutes), and 5 duplicate certificates per week for the same set of names. So get DNS right before the first deploy with `https://`, and do not delete and re-add the domain repeatedly.
- **DNS provider.** The repo shows none (no Cloudflare or registrar files). If the maintainer uses Cloudflare's proxy ("orange cloud"), the certificate challenge and `x-forwarded-for` handling change; this research did not cover it.
- **APP_URL** must equal `https://myvgc.app` exactly (`.env.example`). If `www` redirects to the apex, log-ins from `www` never succeed, so the redirect has to happen first.

## 3. Production Postgres, backups and a tested restore

Sources: [Coolify scheduled Postgres backups](https://coolify.io/docs/databases/backups), [Coolify restore](https://coolify.io/docs/databases/restore), [pg_restore (17)](https://www.postgresql.org/docs/17/app-pgrestore.html), [Continuous archiving (17)](https://www.postgresql.org/docs/17/continuous-archiving.html), checked 2026-12-18.

- **Version.** `compose.yaml` and CI use `postgres:17-alpine`; the Coolify database should be Postgres 17 too, so a restore target matches (Coolify's page: "make sure the backup matches the target engine and version").
- **How a backup runs.** A schedule runs `pg_dump` in the database container on the database's server, writes under `/data/coolify/backups`, then uploads to each chosen S3-compatible destination. "If the database is stopped when the schedule fires, Coolify skips that execution". The default timeout is 3600 s.
- **Retention.** Three limits (Backups to keep, Days to keep, Maximum storage in GB), each unlimited at `0`; a backup is deleted when any set limit is reached. S3 retention is separate, per destination. Set both: S3 is the copy that survives losing the server.
- **Failure.** Notifications go out on the first failure and then at most once a day; Coolify never disables a schedule. "S3 warning" means an upload failed. This does not feed `report-failure.yml`, which only watches GitHub workflows, so backup failures need Coolify's own notification channel set up (which channels exist was not checked).
- **Restore.** The Backups page of the running database > Import backup, from a file or a storage path, with a check step and "Show import command". Accepted: SQL, custom, tar, all-database dumps, gzip/bz2/xz/zip. "PostgreSQL restores run in one transaction", replace-existing is off by default, and Coolify says to "stop application writes and take a separate backup of the target before importing". Coolify itself recommends restoring into a disposable database first.
- **Tested restore, a plan that fits "done when".** Create a throwaway Coolify Postgres 17 database, import the newest S3 backup into it, then check the row counts of a few tables and that `apps/api/drizzle` migrations table matches the production one. Better still, point a throwaway container of the same image at it and have `/api/health` answer `ok`. Write down the date and the backup used.
- **Outside Coolify.** `pg_restore --clean --if-exists --create` drops and recreates; `--single-transaction` implies `--exit-on-error` and cannot combine with `--jobs`. Useful if the restore is tried on a laptop with a downloaded S3 file.
- **What logical dumps cannot do.** Postgres says `pg_dump` output "cannot be used as part of a continuous-archiving solution". Point-in-time recovery needs `wal_level`, `archive_mode` and an `archive_command`, plus base backups. Coolify's backup page describes none of this, and the Coolify database settings for custom Postgres configuration were not checked. Recovery point is therefore the schedule interval. Choose the interval deliberately.
- **Uploads.** Teamsheet PDFs live in `/data/uploads` (`compose.yaml` comment: "Back them up along with the database"). Coolify's database backup does not include a persistent storage volume. Either set `S3_BUCKET` (and its `S3_*` keys) so uploads are off the server, or script a volume backup. Whether Coolify can back up an application's volume was not verified.
- **Credentials.** The backup storage's keys are Coolify-side settings, not `.env` values; keep them separate from the app's `S3_*` keys.

## 4. Configuration and secrets

Source: [Coolify environment variables](https://coolify.io/docs/knowledge-base/environment-variables), checked 2026-12-18.

- Variables belong to each application, so a second Coolify application (or a second project or environment) has its own set. Shared values can be referenced as `{{environment.KEY}}` and similar; do not use them for secrets that must differ between sites.
- **Lock secrets.** A locked variable is hidden in UI and API, and "a lock is permanent". Lock `BETTER_AUTH_SECRET`, `ANTHROPIC_API_KEY`, `S3_SECRET_ACCESS_KEY` and the database password.
- **Runtime only.** For secrets "the app reads only after startup", set Build time to "Not available during build". The image is prebuilt, so none of MyVGC's variables are needed at build time.
- **Production values to set** (names from `.env.example`): `APP_URL=https://myvgc.app`, `BETTER_AUTH_SECRET` (new, not the dev site's; changing it signs everyone out), `DATABASE_URL` from the Coolify database's internal URL, `ALLOW_SIGNUPS` (a decision, see below), `ANTHROPIC_API_KEY` (a separate key, ideally with its own spend limit and its own Anthropic workspace, so dev reads and production reads cost separately; Anthropic's workspace features were not checked here), `TEAM_READER_DAILY_LIMIT` (it caps each User's reads, not total spend), optionally `S3_*`. Do not set `MYVGC_RELEASE_VERSION` (baked into the image) or `PORT` (3000 in the image).
- **Never in the repo.** CLAUDE.md forbids writing the Orbit address; the same holds for hostnames of the Coolify panel in committed files (use the repository variable `COOLIFY_URL`).

## 5. How a release reaches production

Sources: [Coolify Docker Image deployments](https://coolify.io/docs/applications/deployments/docker-image), [Update application API](https://coolify.io/docs/api-reference/api/operations/update-application-by-uuid), and the earlier note, checked 2026-12-18.

- **Auto from `:latest` (what is built).** Coolify does not watch the registry. The Deploy workflow triggers it after each release. The docs warn: "If you leave both Tag and SHA256 Digest empty, Coolify uses `latest`", and "A mutable tag can point to different image content in a later deployment". Restart also re-pulls, so a Coolify restart can ship a newer release unprompted.
- **Pinned tag.** In General > Docker Registry, set Tag to a Release version such as `0.3.8`, and redeploy. For the API, `PATCH /applications/{uuid}` accepts `docker_registry_image_name` and `docker_registry_image_tag`. A "pin per release" flow would be: Deploy sets the tag to the released version, then triggers the deploy. Cost: a workflow change under `.github/` (risky path), and a token that can also write the application (the earlier note says `deploy` and `read` suffice today; which ability `PATCH` needs was not checked).
- **Digest pin** is the strongest ("A digest always identifies the same content"), at the cost of looking up the digest.
- **Rolling update and health** (earlier note, from Coolify's [rolling updates](https://coolify.io/docs/knowledge-base/rolling-updates) and [health checks](https://coolify.io/docs/knowledge-base/health-checks) pages): Docker Image apps get rolling updates only with a Coolify-side health check on and no host port or fixed container name. The new container migrates first, the old one serves on the migrated schema until the new one is healthy, and a failed deploy keeps the old one.
- **Rollback.** Coolify's docs list "rollbacks" in the applications index, with no procedure on the fetched pages. The documented mechanism is: put the earlier tag (or digest) in General > Docker Registry and Redeploy. Not verified: whether Coolify's own rollback feature works for Docker Image apps. The migrated database stays ahead (ADR 35), so rolling back an image is safe only because migrations add or widen. Rolling back the database means restoring a backup, which loses what was written since.
- **Gap to decide.** Deploy's Hosted version check fails if the served version is older than the one released, so a deliberate rollback would fail that check on the next run; and the next merge's release moves `:latest` forward again, so a rollback holds only if the app is pinned to a tag. Pinning and auto-deploy conflict unless the workflow is changed.
- **Smoke.** `pnpm smoke` runs Playwright against a running app (default `http://localhost:3000`). Its use against production (signs up a User?) was not read; check what the test creates before pointing it at real data.

## 6. Failure reporting

- `report-failure.yml` already lists `Deploy` in `workflow_run.workflows` and in the dispatch options, so a failed deploy opens or comments on a Bug "Deploy workflow failed" (needs the secrets `ORBIT_URL` and `ORBIT_TOKEN`). The issue's bullet is effectively met; the open step is the live trial in jobanmendpara/myvgc#635 step 6.
- Not covered by it: failed database backups, expired certificates, the site being down between releases. Outside what this repo does today; Coolify's notifications or an external uptime check on `https://myvgc.app/api/health` would be the options. Not researched further.
- `report-failure.yml` and `deploy.yml` are `.github/` paths, so changing them needs the maintainer's `approved` label.

## 7. What `www.myvgc.app` should do

Coolify offers three settings: no redirect, redirect to www, redirect to non-www ([domains](https://coolify.io/docs/knowledge-base/domains)). The repo uses the bare apex everywhere in the issue, and `APP_URL` is a single address, so the fit is a redirect to `https://myvgc.app`. It needs a DNS record and a certificate for `www` too. Skipping `www` altogether is allowed, but a visitor who types it gets an error.

## Not verified

- Anything about a dev site beyond what the ADRs call the hosted Coolify install.
- The Coolify version now current (v4.7.10 was read on 2026-11-30; no newer check).
- Coolify's default proxy, DNS record types, volume backup, notification channels, and rollback for Docker Image apps.
- The ability a token needs for `PATCH /applications/{uuid}`.
- Server size, provider and region, since no repo file names them.

## Open questions for the maintainer

1. Is there a dev site at all, and where? If yes, is production a second Coolify application on the same Coolify, or a separate Coolify and server? That decides whether `deploy.yml` needs a second set of variables or a GitHub environment.
2. Auto from `:latest`, or pinned tags? If pinned, accept the workflow change (a risky path) and the token's wider rights?
3. Which DNS provider hosts `myvgc.app`, and is any CDN or proxy in front of it?
4. Where do backups go (which S3-compatible provider), how often, how long are they kept, and is losing up to one interval of data acceptable, or is point-in-time recovery wanted?
5. Uploads: set `S3_BUCKET` for production, or keep `/data` on the server and find a way to back it up?
6. `ALLOW_SIGNUPS` on production: open, or closed after the first account?
7. Which Anthropic key and spend limit for production, and what daily limit per User?
8. Where should backup failures and downtime go (Coolify notifications to which channel, or an external uptime check)?
9. Should `pnpm smoke` run against production after each deploy, or only once for the done-when?
