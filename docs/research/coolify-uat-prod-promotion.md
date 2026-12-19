# Coolify UAT and prod: pinned tags, data, rollback and today's setup

Checked 2026-12-19 for MyVGC (MYVGC-882, part of the map MYVGC-881, whose destination is an ADR that amends ADR 43). This note gathers facts only. It decides nothing.

Method:
- Repo facts cite `path:line` or the file. Coolify facts cite Coolify's public docs or its source at the `v4.7.10` tag (the version `docs/research/coolify-redeploy.md` read; it is on the branch `research/coolify-redeploy`). Whether the maintainer's instance runs v4.7.10 was not checked.
- The instance was read with the Coolify MCP's `list_*` and `get_*` tools only. Nothing was deployed, changed or rolled back, and no environment variable value was read. Coolify UUIDs and tokens are left out on purpose.
- Terms: the environments are dev (local only), UAT (pre-production Coolify environment) and prod. Coolify's own tag feature is written "Coolify tag" to keep it apart from an image tag.

## Summary

- **A pinned image tag is possible, in two steps, not one.** Set the app's image tag (`docker_registry_image_tag`, for example `0.4.7`) with `PATCH /api/v1/applications/{uuid}`, then run `POST /api/v1/deploy?uuid=...`. The deploy call has no image-tag parameter in the docs read. Both apps are Docker Image apps today and both are set to the tag `latest`.
- **`scripts/coolify-deploy.sh` and `deploy.yml` serve exactly one app** (one `COOLIFY_APP_UUID`) and never set a tag. To target UAT and prod separately they need a per-environment app UUID (and probably token), a PATCH step for the tag, and `.github/` changes, which need the maintainer's `approved` label.
- **UAT and prod each have their own Postgres resource and their own `/data` volume**, on one shared Coolify server (`localhost`). Prod's app and database have never run: the app has no deployments and the database has no start time.
- **Copying prod data into UAT is a whole-database copy of personal data**, which ADR 5 and ADR 23 do not forbid in so many words but which both make awkward: ADR 23's Data export leaves out the account on purpose.
- **Rollback is a re-deploy of an older image, not an undo.** An applied migration stays applied. ADR 35 is what makes that safe, for one step back.
- **Both Coolify rollback and a pinned tag need older images to exist.** Today the host holds one local image for MyVGC, tagged `latest`, so there is nothing to roll back to yet.

## 1. Redeploying to a pinned image tag; what the repo already does

### 1.1 Can the Docker Image application be redeployed to a pinned tag?

- **Yes, by saving the tag and then redeploying.** Coolify's Docker Image page: set **Tag** to "a version such as `1.4.0`" (or a SHA256 digest, not both); "Changing the saved reference alone does not deploy it", you then redeploy, which "pulls the selected image before applying the replacement". If both fields are empty it uses `latest` ([Docker Image deployments](https://coolify.io/docs/applications/deployments/docker-image)). Redeploying a mutable tag pulls whatever it points to now (same page).
- **Through the API, the tag is a field of the application update call.** The API reference lists `docker_registry_image_name` and `docker_registry_image_tag` as optional strings of the update-application operation ([Update application by UUID](https://coolify.io/docs/api-reference/api/operations/update-application-by-uuid)). That page names no token ability for these fields; it only says the `deploy` ability is needed for a manual webhook secret. The MCP exposes this as `manage_application`, which needs `write` (per the MCP's own `coolify_help` text, "Changes ... requires token ability write"). Not tried, because Coolify was read-only for this research.
- **The deploy call cannot carry a tag.** `POST /api/v1/deploy` takes `uuid`, `tag`, `force`, `pr` (and `cancel_previous` in v4.7.10), where `tag` is a Coolify tag that selects resources, not an image tag ([Deploy by tag or UUID](https://coolify.io/docs/api-reference/api/operations/deploy-by-tag-or-uuid); `docs/research/coolify-redeploy.md`, "The deploy API"). Whether the deploy call accepts an image-tag override was not found; treat it as no.
- **Token abilities per step** (from `routes/api.php` at v4.7.10 and the Coolify redeploy note): `deploy` for `POST /deploy`, `read` for `GET /deployments/{uuid}`. The PATCH route's ability was not read (the route file was only searched for rollback). The deploy workflow's token today is described only as needing `deploy` and `read` in `docs/research/coolify-redeploy.md`; a PATCH step would likely need `write` too. Unverified.
- **A Coolify token reaches every app of its team.** The MCP's tools are scoped to "the authenticated team". The two MyVGC apps are in one project (MyVGC) and one team, so one token can deploy either; separate tokens per environment would need separate Coolify teams. Unverified for the API: the REST docs describe team scope ([Permissions](https://coolify.io/docs/api-reference/permissions)), which was not read in full.
- **Behaviour of a pinned tag in a rolling update is the same as for `latest`.** The new container starts, migrates, and is waited for through its health check (see 1.3).

### 1.2 What `scripts/coolify-deploy.sh` and `deploy.yml` already do and assume

Sources: `scripts/coolify-deploy.sh`, `.github/workflows/deploy.yml`, `scripts/check-deployed-version.sh`.

| Aspect | What the repo does |
| --- | --- |
| Trigger | `workflow_run` after `Release` or `Auto-release` completes with success, plus `workflow_dispatch` (a run by hand "redeploys whatever `:latest` is now"). |
| Decide whether to deploy | Looks up the tags pointing at the released commit; deploys only for a `vX.Y.Z` tag without a pre-release suffix. Outputs the version without `v` as `tag`. |
| Variables and secret | `vars.COOLIFY_URL`, `vars.COOLIFY_APP_UUID`, `secrets.COOLIFY_TOKEN`; and for the check `vars.MYVGC_URL` (the public address, not the Coolify panel). |
| Deploy call | `POST $COOLIFY_URL/api/v1/deploy?uuid=$COOLIFY_APP_UUID`, `Authorization: Bearer`, retry once after a 429 (`Retry-After`, 60 s default, at most 120 s). No image tag is sent or set. |
| Waiting | Takes `deployments[0].deployment_uuid` from the reply (a 200 without it fails), polls `GET /api/v1/deployments/{uuid}` every `COOLIFY_POLL_INTERVAL` (5 s) up to `COOLIFY_DEPLOY_TIMEOUT` (900 s); `finished` is success; `failed`, `cancelled-by-user` and `skipped` fail. |
| Version check | `scripts/check-deployed-version.sh` asks `$MYVGC_URL/api/health` for up to 150 s; passes when `status` is `ok` and the version equals or is newer than the released one (`:latest` may have moved on). |
| Skips | Without `COOLIFY_URL`, `COOLIFY_APP_UUID` or the token the deploy exits 0 with a notice (a self-hoster's fork); without `MYVGC_URL` it deploys but skips the check with a warning. |
| Concurrency | One group, `deploy`, no cancelling of a deploy in progress. |
| One app only | Yes: a single `COOLIFY_APP_UUID` and single `MYVGC_URL`; nothing names an environment. `docs/research/dev-site-hosting.md` ("The deploy is parameterised by variables") already says a second target "needs a change to `deploy.yml`". |
| Assumed about Coolify | The app is a Docker Image app with rolling updates and its own health check; migrations run at start-up and must keep the previous release working (header comment of `deploy.yml`; ADR 35). |
| Failure report | A failed deploy run opens a Bug in the tracker (`report-failure.yml`, per the script header). |

### 1.3 What would change to target UAT and prod separately

This lists what the facts imply, not a decision.

- **Variables:** GitHub Actions variables and secrets can be scoped to a GitHub Environment (`uat`, `prod`) so the same names (`COOLIFY_APP_UUID`, `MYVGC_URL`, and possibly `COOLIFY_TOKEN`) resolve differently per job. Not read in this research; GitHub documents it under "Using environments for deployment". The existing names would work unchanged inside two jobs, or `scripts/coolify-deploy.sh` could be run twice with different values.
- **Promotion to prod needs an image tag the script can set.** Today the script never sets a tag, and both apps use `latest`, so UAT and prod would get the same image whenever each redeploys. To hold prod back while UAT moves on, the script (or a new step) must PATCH `docker_registry_image_tag` to the Release version (for example `0.4.7`) on the app, then deploy. If prod keeps `latest`, a prod redeploy gets whatever `latest` is at that moment, which may be newer than what UAT verified.
- **Release publishes `latest` on every merge** (ADR 43), so UAT could stay on `latest` and prod on a pinned tag, but then "the version UAT verified" is only known by reading `GET /api/health` on UAT (`version` is the Release version without the `v`, `docs/adr/0043-...md`).
- **The version check** compares `>=` the released version. For a pinned prod deploy, equality would be the right check; the script's "same or newer" rule was written for `latest`.
- **Workflow trigger and risk:** any of this is `.github/` and `scripts/`, a risky path; the PR needs the maintainer's `approved` label (ADR 43, last consequence; `CLAUDE.md`).
- **Concurrency:** one `deploy` group serialises all deploys. Two environments in one group would also serialise UAT behind a prod deploy; whether that is wanted is a design question.

## 2. Databases, and copying prod data into UAT

### 2.1 Does each environment have its own database?

- **Yes, as separate Coolify resources.** The MyVGC project has two environments, `uat` and `prod`, and two standalone PostgreSQL resources. Filtering `list_databases` by environment shows one database in each. Both run `postgres:17-alpine`, the same major version as `compose.yaml` (`docs/research/dev-site-hosting.md`).
- **Both are on the same Coolify server** (the only server, `localhost`, reachable and usable), so UAT and prod share a machine and a Docker host, not a database.
- **Each app has its own `/data` volume** (persistent storage mounted at `/data`, which is where uploaded Teamsheets go unless `S3_BUCKET` is set, per `.env.example` and `docs/research/dev-site-hosting.md`).
- **State today:** UAT's database is `running:healthy`, started 2026-12-18. Prod's database is `exited:unhealthy` with no start time recorded (`started_at` null), and prod's app has no deployments and no container. The reason is out of scope.
- **Neither database has a backup schedule** (`list_database_backups` returned none for both), and the database resources carry no environment variables of their own.
- **Which database each app uses was not confirmed.** The link is in `DATABASE_URL`, whose value was not read. Both apps list the same variable names (see 4). Treat "UAT app uses the UAT database and prod app the prod one" as likely, not verified.

### 2.2 What copying prod data into UAT would take

The repo documents a whole-install route and a per-User route. The facts for each:

1. **Whole-database copy (`pg_dump` and restore).**
   - `README.md` (Backing up and restoring) documents `docker compose exec -T db pg_dump -U myvgc -d myvgc --format=custom`; the restore section sits next to it. Coolify's own database backups are scheduled `pg_dump`s ("These are dumps, not point-in-time recovery", [Coolify, Databases](https://coolify.io/docs/databases/), as quoted in `docs/research/dev-site-hosting.md`). The MCP has a read tool, `get_database_import`, whose use was not explored, and no backup exists on either database today.
   - **Direction of versions:** ADR 35 only protects an old release running on a newer schema. A dump from prod restored into UAT works when UAT's release is the same or newer than prod's; a dump from a newer UAT into an older prod would not be safe. Migrations then run at UAT's next start (ADR 15).
   - **Uploads are separate.** The dump holds database rows, not the files in the `/data` volume (or the S3 bucket). Copying only the database could leave records pointing at files UAT does not have (ADR 27, `docs/adr/0027-storing-uploaded-teamsheets.md`, was not read for the exact failure mode).
   - **Secrets differ per install.** `BETTER_AUTH_SECRET` is per app; how Better Auth treats sessions and any secret-encrypted columns after a restore under a different secret was not checked. Password hashes and sessions are in the dump (below).
   - **Prod must have data to copy.** Prod's database has not run yet, so today there is nothing to copy.
2. **Per-User Data export and import (ADR 23).** A User can export their own data and import it into any install, and "Import adds; it never deletes or changes". This copies one User's domain data, not accounts, so UAT would need that User to sign up on UAT first.

### 2.3 Privacy constraints in ADR 5 and ADR 23

- **ADR 5:** every install has real accounts with email and password; "Every record that holds user data is owned by a User". So a whole-database copy carries each User's email, password hash and sessions (ADR 23 names these as account data) together with their Teams, Opponents, Notes and Player details.
- **ADR 23:** a Data export "leaves out everything about the account (email, password, sessions, role, ban state) and any uploaded files"; "Backing up a whole install stays with `pg_dump`". The ADR's purpose is that "a User should be able to move their data to another install", which is the User's own action on their own account; it does not describe an operator copying every User's data to a second install.
- **Player details** include a date of birth (`docs/adr/0026-date-of-birth-is-a-player-detail.md`, titled in the ADR list; its content was not read) and are included in the Data export (ADR 23), so a copy includes it.
- **What the ADRs do not say:** whether copying prod User data into a pre-production environment is allowed, whether the privacy notice (if one exists) covers it, or any anonymisation rule. No ADR in `docs/adr/` was found on this; `grep` for a privacy policy was not run. This is an open question for the amending ADR.
- **Environment exposure:** UAT is a public URL with its own `ALLOW_SIGNUPS` and no HTTP basic auth (`is_http_basic_auth_enabled` false), so prod data copied into it is reachable by anyone who can log in as a copied User, subject to knowing a password.

## 3. Rollback

### 3.1 What Coolify offers

- **Two read/write tools and routes:** `GET /api/v1/applications/{uuid}/rollback-images` (ability `read`) and `POST /api/v1/applications/{uuid}/rollback` (ability `deploy`), at `routes/api.php` v4.7.10. The MCP wraps them as `list_rollback_images` and `rollback_application` ("Queue a rollback deployment of an application ... to a previous image tag", `coolify_help`). `rollback_application` was not called.
- **Where rollback images come from** (`app/Actions/Application/GetRollbackImages.php`, v4.7.10): the images on the server (`docker images`, kept only when the repository matches the app's image name, one entry per tag), plus the commits of up to the 10 most recent successful production deployments. Registry entries are skipped for `dockerimage` and `dockercompose` apps. So for a Docker Image app, the list is the local images on the host only.
- **Validation:** a rollback is accepted only to a listed rollback image or the commit of a successful, non-rollback production deployment (same file, `allowsRollbackTo`).
- **Nothing is deleted by listing.** The code "doesn't delete any images"; how long old local images stay is down to Docker cleanup on the server (not read; `docker_cleanup` is an MCP tool, not called).
- **The public docs describe no rollback feature** for Docker Image apps. The Docker Image page says nothing about it; two plausible rollback pages returned 404. The manual route that is documented is the one in 1.1: save the earlier tag (or digest) and redeploy ([Docker Image deployments](https://coolify.io/docs/applications/deployments/docker-image)).
- **Whether `rollback_application` also saves the tag on the app was not found.** If it does not, the next ordinary deploy goes back to the saved tag (`latest`). Unknown; read the controller's rollback method (the file is about 400,000 characters and only the first 100,000 were read).

### 3.2 Today's rollback images

- UAT: one local image, tag `latest`, created 2026-12-18 18:17 UTC, marked current.
- Prod: the same single image and tag, not current (no container is running).
- So Coolify can roll back to nothing but the tag it already runs. Pinned, versioned tags would add one local image per pulled version, and so give something to roll back to; a mutable `latest` retags in place.

### 3.3 Interaction with ADR 35's rolling updates and an applied migration

- **Rolling update:** a new container starts, migrates the shared database, and only then replaces the old one; if it never becomes healthy, Coolify removes it and the old one keeps serving on the migrated database (ADR 35, Context; Coolify, [Rolling updates](https://coolify.io/docs/knowledge-base/rolling-updates)). The deployment is `failed`, which the deploy script reports.
- **A migration cannot be undone by rollback.** Migrations only add or widen (ADR 35, Decision), run forward at start-up (ADR 15), and nothing in the repo runs a down-migration. Rolling the app back one release leaves the schema one migration ahead, which ADR 35 says "is safe under this rule".
- **How far back is safe is not guaranteed.** ADR 35 protects "the previous release". Rolling back two or more releases past a migration that dropped or tightened something (allowed after the two-release split) is outside what ADR 35 promises. A drop in release N+1 breaks release N-1 only if N-1 still read the column; N-1 may predate the release that stopped using it. Not tested.
- **Rollback and later release:** after a rollback to an older image, the next forward deploy re-runs only the migrations not yet applied, in order (ADR 35, Consequences).
- **The Release version check:** `scripts/check-deployed-version.sh` passes when the version served is the same or newer, so after a deliberate rollback it would fail, because the version served is older. A rollback outside the workflow is not checked by it; one through the workflow would need an exact-version mode (see 1.3).
- **Data rollback:** an image rollback does not restore data. A restore means a database backup, and none is scheduled on either environment (2.1).

## 4. How UAT and prod are configured today

Read with `get_application`, `get_database`, `list_env_keys`, `list_deployments`, `list_storages`, `list_database_backups` and `list_rollback_images` on 2026-12-19.

| Setting | UAT | Prod |
| --- | --- | --- |
| Coolify environment | `uat` (renamed from `dev`) | `prod` |
| Domain | `https://uat.myvgc.app` | `https://myvgc.app` |
| Application type | Docker Image (`dockerimage`) | Docker Image (`dockerimage`) |
| Image | `ghcr.io/jobanmendpara/myvgc` | the same |
| Tag | `latest` | `latest` |
| Status | `running:healthy` | `exited:unhealthy`, no container (out of scope) |
| Port exposed | 3000, no host port mapping | the same |
| Health check | enabled, HTTP `GET` `/api/health` on port 3000, host `localhost`, expects 200, interval 5 s, timeout 5 s, retries 10, start period 5 s | the same |
| Image's own `HEALTHCHECK` used | no (`custom_healthcheck_found` false) | no |
| Persistent storage | one volume at `/data` | one volume at `/data` |
| Deployments | 6 recorded: latest `finished` (2026-12-18 23:54 UTC), earlier ones `failed` and `cancelled-by-user`; none flagged as API-triggered | none |
| Database | its own `postgres:17-alpine` resource, `running:healthy`, not public | its own `postgres:17-alpine` resource, `exited:unhealthy`, not public |
| Database backups | none scheduled | none scheduled |
| HTTP basic auth | off | off |
| Server | the single Coolify server, `localhost` | the same server |
| Resource limits | none set (memory and CPUs `0`) | none set |

- **Environment variable names** (`list_env_keys`, names only): `APP_URL`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `ALLOW_SIGNUPS`, each present once as a normal variable and once as a preview variable. The same set on both apps. Not set: `ANTHROPIC_API_KEY`, `TEAM_READER_*`, `S3_*`, `MYVGC_VERSION` (the `compose.yaml` variable, not used by Coolify). The names come from `.env.example`.
- **Both apps show the same variable identifiers and the same `config_hash`.** Either the tool lists one shared set, or the prod app was copied from UAT. Whether the variable values differ (they must for `APP_URL`, `DATABASE_URL`, `BETTER_AUTH_SECRET`) was not checked, because values may not be read. Unknown.
- **The health check is the Coolify one**, which `docs/research/coolify-redeploy.md` recommends, set to the same path and port as the image's `HEALTHCHECK`. Its start period (5 s) is shorter than the image's (20 s, per that note), and migrations run during it; with 10 retries at 5 s the total wait is about 55 s. Whether a large future migration fits was not tested.
- **Neither app sets a pinned tag**, so the pinned-tag promotion in section 1 is not in use yet.
- **`MYVGC_URL`, `COOLIFY_URL`, `COOLIFY_APP_UUID` and `COOLIFY_TOKEN` in GitHub** (repository variables and secret) were not read. Which app the existing deploy workflow points at, UAT or prod, is unknown. The UAT deployments listed are not marked as API-triggered, which suggests the workflow has not deployed to it yet (`is_api` false on all six; a field that may not reflect every trigger).
- **Shared failure domain:** both environments run on one server and one Docker host, so a runaway UAT container can affect prod (`docs/research/dev-site-hosting.md`, option A, "Blast radius").

## What remains unknown

- Whether `PATCH /applications/{uuid}` and the `manage_application` tool need `write` or `deploy` for the image tag, and whether one token can be limited to one environment or one app.
- Whether `rollback_application` saves the chosen tag on the app, and how long Coolify keeps old local images.
- Which database each app's `DATABASE_URL` names; whether the variable values differ between UAT and prod (the key identifiers are identical).
- Which app the repo's `COOLIFY_APP_UUID` and `MYVGC_URL` point at today.
- Whether copying prod User data into UAT is acceptable under the privacy terms the install shows to Users, and how sessions, secrets and uploaded files behave after a database restore under another `BETTER_AUTH_SECRET`.
- Whether Coolify's restore tooling (`get_database_import`) can restore a dump into the UAT database without wiping its volume.
- Whether a migration large enough to outlast the 55 s health-check window can occur; the check is shorter than the image's own.
- The Coolify version of the maintainer's instance (the research above read v4.7.10).

## Sources

- Repo: `scripts/coolify-deploy.sh`, `scripts/check-deployed-version.sh`, `.github/workflows/deploy.yml`, `docs/adr/0005`, `0015`, `0023`, `0035`, `0043`, `docs/research/dev-site-hosting.md`, `README.md` (backing up), `.env.example`, `CONTEXT.md` (Release version, Data version).
- Branch `research/coolify-redeploy`: `docs/research/coolify-redeploy.md`.
- Coolify docs: [Docker Image deployments](https://coolify.io/docs/applications/deployments/docker-image), [Update application by UUID](https://coolify.io/docs/api-reference/api/operations/update-application-by-uuid), [Deploy by tag or UUID](https://coolify.io/docs/api-reference/api/operations/deploy-by-tag-or-uuid), [Rolling updates](https://coolify.io/docs/knowledge-base/rolling-updates), [Databases](https://coolify.io/docs/databases/).
- Coolify source at `v4.7.10` ([coollabsio/coolify](https://github.com/coollabsio/coolify/tree/v4.7.10)): `routes/api.php`, `app/Actions/Application/GetRollbackImages.php`, `app/Http/Controllers/Api/ApplicationsController.php` (first 100,000 characters only).
- The maintainer's Coolify instance, read only through the Coolify MCP on 2026-12-19.
