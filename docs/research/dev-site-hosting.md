# Hosting a dev site at dev.myvgc.app

Checked 2026-12-18 for MyVGC (#896, "Set up a dev site at dev.myvgc.app"). This note compares where and how to run a second, non-production install of the published image over HTTPS. It does not make the decision.

Notes on method:
- Repo facts cite `path:line`. External facts cite the provider's own documentation or pricing page, fetched 2026-12-18. No blog posts or aggregator pages were used.
- Prices are list prices on the date above, excluding tax, and move often. A figure marked "unverified" could not be read from a primary source.
- The pages were read through a summarising fetch tool, not a browser, so a number worth building a budget on should be re-read on the live page.

## 1. Local facts

### What the repo already says about hosting

- **There is a production host plan, and it is Coolify.** The `Deploy` workflow redeploys "the maintainer's hosted MyVGC" on Coolify after every release that moved `:latest` (`.github/workflows/deploy.yml:1-12`, `scripts/coolify-deploy.sh:1-5`). ADR 35 says MyVGC runs there "as a Docker Image application with rolling updates" (`docs/adr/0035-migrations-keep-the-previous-release-working.md:7-10`).
- **Production is not live yet, as far as the repo shows.** `docs/wiki/chief-round-2026-12-12.md:52,62` says the hosted version check is "untested live until #635 sets `MYVGC_URL` and the Coolify variables", and #635 ("Coolify hosting") was still open on 2026-12-12. Without `COOLIFY_URL`, `COOLIFY_APP_UUID` and the secret `COOLIFY_TOKEN`, the deploy step skips with a notice (`.github/workflows/deploy.yml:5-9`).
- **Which machine Coolify runs on is not written down anywhere in the repo.** `grep` finds no VPS provider, region or domain for production. `myvgc.app` itself appears nowhere in the repo. The only price hint is an unrelated note that a Plan server costs "about 7 euros a month on a VPS" (`docs/adr/0033-track-work-in-github-issues.md:32`). Treat the production host as unknown.
- **The deploy is parameterised by variables, not hard-coded.** `scripts/coolify-deploy.sh:30-39,55` posts to `$COOLIFY_URL/api/v1/deploy?uuid=$COOLIFY_APP_UUID` with a bearer token and polls for `finished`. One workflow run targets one app UUID, so a second target (dev) needs a change to `deploy.yml`, which is under `.github/`, a risky path that needs the maintainer's `approved` label (`docs/adr/0043-every-merge-releases-the-next-patch-version.md`, last Consequences line).

### The image and its needs

- **Image:** `ghcr.io/jobanmendpara/myvgc`, tagged with each version (`0.3.8`) and `latest`, for amd64 and arm64 (`.github/workflows/release.yml:1-2,67-69,127-131`; `docs/wiki/shipping-flow.md` v0.3.0 entry). A pre-release tag such as `v0.2.0-rc.1` does not move `latest` (`.github/workflows/release.yml:127`). Images are built only from version tags, so there is no per-PR or per-branch image. A dev site can follow a release; it cannot show an unmerged change without a new publishing path.
- **The image is public.** An anonymous token request to `ghcr.io/token` followed by a manifest request for `jobanmendpara/myvgc:latest` returned HTTP 200 on 2026-12-18. GitHub says public Container registry packages can be pulled anonymously, and that a package cannot be made private again once public ([GitHub Docs, package visibility](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility)). So no registry credentials are needed on any host below.
- **Every merge releases** the next patch and moves `:latest` (ADR 43, `docs/adr/0043-every-merge-releases-the-next-patch-version.md:12-14`). ADR 43 itself notes "Pinning `MYVGC_VERSION` stays the way to hold back" (`:26`). `compose.yaml:7` already reads `${MYVGC_VERSION:-latest}`.
- **Postgres is required**, version 17 in `compose.yaml:30`. Migrations run when the app starts (ADR 15, `docs/adr/0015-image-distribution-and-config.md:9-10`) and must keep the previous release working (ADR 35), which matters on any host that overlaps old and new containers.
- **Required configuration** (`.env.example`): `DATABASE_URL`, `BETTER_AUTH_SECRET` (at least 32 characters; the app refuses the example value), `APP_URL` (exactly as typed in the browser; `https://` gets secure cookies; log-ins only work from it), `PORT` (default 3000). Optional: `ALLOW_SIGNUPS`, `ANTHROPIC_API_KEY` (costs money per image read; the upload is hidden when unset), `TEAM_READER_MODEL`, `TEAM_READER_DAILY_LIMIT`, `S3_*`.
- **Uploaded Teamsheet PDFs** go to `UPLOADS_DIR` (`/data/uploads`, a Docker volume, `Dockerfile` `VOLUME /data`) unless `S3_BUCKET` is set (`.env.example`; `apps/api/src/config.ts:52-56`). A host without persistent disk needs the S3 route or accepts losing uploads on redeploy.
- **Health:** `GET /api/health` is public, runs `select 1` against the database, returns `{status:'ok', version}` or 503 (`apps/api/src/app.ts:78-88`). The `Dockerfile` has a `HEALTHCHECK` on it. `scripts/check-deployed-version.sh` already checks a public address's version after a deploy.
- **HTTPS front end:** the README tells self-hosters to "put a reverse proxy such as Caddy or nginx in front of port 3000 and set `APP_URL` to the `https://` address" (`README.md:72`). The copy-paste button and offline use need HTTPS or `localhost` (`README.md:72`).
- **Existing auto-update guidance:** `README.md:90-115` documents Watchtower (the `nickfedor/watchtower` fork) for Compose installs, with its caveats: no rollback, migrations run on restart, Docker socket access, and "once a day" polling.
- **Anthropic key:** ADR 24 (`docs/adr/0024-reading-teams-from-files.md:17`) makes image reading opt-in with `ANTHROPIC_API_KEY`, default model `claude-haiku-5-5`, and an optional `TEAM_READER_DAILY_LIMIT`. A dev install can leave the key unset, or use its own key with a low limit.
- **Display of a non-production environment:** nothing in the repo marks an install as "dev" (no banner, no robots rule). Unverified whether one exists in the web app; a grep for `dev.myvgc` and `noindex` was not run beyond the broad search above.

## 2. What "separate from production and local dev" requires

- A separate Postgres database (its own credentials and volume), so a dev migration or a reset cannot touch production. Sharing a Postgres server with a separate database is possible; sharing a database is not acceptable.
- A separate `BETTER_AUTH_SECRET`, so a dev session cookie is not valid on production (the cookie is host-scoped, but separate secrets remove the question).
- A separate `APP_URL` of `https://dev.myvgc.app`.
- A separate Anthropic key or none.
- Signups: `ALLOW_SIGNUPS` defaults to true and "the first account can always be created" (`.env.example`), so on a public URL the first visitor to a fresh install can create the first account. Decide whether dev is open, closed after the maintainer signs up, or behind an access layer. See open questions.
- Local dev uses `pnpm db:up` Postgres on `localhost:5432` (`README.md:169`); a remote dev database must never be reachable with those credentials.

## 3. Options compared

All prices are for one small always-on app plus one small Postgres, which is what the dev site needs. Load is a handful of users.

| Option | Rough monthly cost | TLS and DNS | Postgres | Image follow | Main gotcha |
|---|---|---|---|---|---|
| A. A second Coolify app on the production Coolify server | No new server, if the host has room | Automatic Let's Encrypt via Traefik; DNS A record to the server | One-click Postgres resource, own credentials | Existing deploy script, second app UUID | Dev and prod share a machine: a runaway dev container can starve production |
| B. A small VPS with Docker Compose and Caddy | Hetzner CPX02 from EUR 5.49 (Helsinki), EUR 6.49 (Falkenstein) | Caddy automatic HTTPS | `postgres:17-alpine` container from `compose.yaml` | Watchtower, or a CI step over SSH | You operate the OS, firewall and backups |
| C. A VPS running its own Coolify | Server plus (Coolify self-hosted: free) | Same as A | Same as A | Same as A | Coolify wants 2 CPU and 2 GB, so a bigger server than B |
| D. Fly.io | App about USD 3.69 to 6.70, plus Postgres USD 4 to 38 | Fly-managed Let's Encrypt | Managed Postgres (Developer USD 4) | CI step with `fly deploy --image` | Volumes are per machine; Developer Postgres is tiny |
| E. Railway | USD 5 plan fee including USD 5 usage | Automatic Let's Encrypt, CNAME plus TXT | Template Postgres service on a volume | Built-in image auto-update | Hobby volume cap, and Postgres is partly your job |
| F. Render | Web USD 7, Postgres USD 6 minimum paid | Managed | Managed, with point-in-time recovery on paid plans | Deploy hook | Free Postgres expires after 30 days |
| G. Google Cloud Run plus Cloud SQL | Cloud SQL alone about USD 7.67 plus storage | Load balancer recommended for custom domains | Cloud SQL | CI step or manual | Most moving parts; domain mapping is Preview |

### A. A second application on the production Coolify

If the production host is the Coolify instance the repo plans for, this adds one Docker Image application and one PostgreSQL resource to it.

- **Cost:** no extra server. Self-hosted Coolify is "Free forever" with "full access to all features" ([Coolify pricing](https://coolify.io/pricing)). Coolify Cloud, the hosted control plane, is USD 5 a month for 2 servers and USD 3 for each more, and you still bring your own servers (same page). Which of the two production uses is not recorded in the repo.
- **TLS and DNS:** Coolify's built-in proxy is Traefik, which "configures a `letsencrypt` certificate resolver using the HTTP challenge" on ports 80 and 443 ([Coolify, Traefik proxy](https://coolify.io/docs/knowledge-base/proxy/traefik/overview)). Create an A record for `dev.myvgc.app` pointing at the server, then set the domain on the application. Coolify's page does not describe DNS requirements; unverified beyond the normal HTTP-challenge need that the name resolves to the server.
- **Postgres:** a database is created with Create New Resource, runs as one container with a named volume, and has "no public endpoint by default". Applications on the same destination network use an internal URL, and the page warns against replacing the container name with an IP ([Coolify, Databases](https://coolify.io/docs/databases/)). Scheduled backups use `pg_dump` to local disk (`/data/coolify/backups`) and optionally S3; "These are dumps, not point-in-time recovery" (same page).
- **Redeploy:** the existing path works unchanged. The Coolify API token needs the Deploy permission and self-hosted instances must have API access enabled; the app must be a Docker Image application ([Coolify, GitHub Actions](https://coolify.io/docs/applications/ci-cd/github/actions)). `scripts/coolify-deploy.sh` already calls `POST /api/v1/deploy?uuid=`. Dev needs its own `COOLIFY_APP_UUID` and a workflow change.
- **Rolling updates:** Coolify starts the new container, waits for the health check, then removes the old one; if the new one is unhealthy it is removed and the old one keeps running. "Old and new versions run at the same time, so database migrations ... must work with both." The old container is stopped first (a brief outage) when a host port is published or a custom container name is set ([Coolify, Rolling updates](https://coolify.io/docs/applications/deployments/rolling-updates)). Do not publish a host port for the app.
- **Mutable tag:** Coolify's own page notes that a mutable tag such as `latest` "can resolve to different content during a later deployment", and recommends tag or digest for immutability ([Coolify, Choose a deployment method](https://coolify.io/docs/applications/choose-deployment-method)). Whether Coolify watches the registry for a new `latest` on its own: the page does not say; unverified. The repo's way is to trigger the deploy from CI.
- **Firewall gotcha:** "Blocking a port with UFW does not guarantee that a Docker-published port is blocked", so use the provider's firewall ([Coolify, Firewall](https://coolify.io/docs/knowledge-base/server/firewall)). Ports 8000, 6001 and 6002 can be closed once the dashboard works through a domain (same page).
- **Fit:** lowest cost and one deploy mechanism for both sites. The risk is blast radius: one server, one Coolify, one set of backups for both.

### B. A small VPS with Docker Compose and Caddy

- **Cost:** Hetzner Cloud Regular Performance CPX02 (1 vCPU, 1 GB RAM, 20 GB NVMe, 20 TB EU traffic) is EUR 5.49 a month in Helsinki and EUR 6.49 in Falkenstein or Nuremberg; CPX12 (1 vCPU, 2 GB) is EUR 9.99 and EUR 11.99; all excluding VAT ([Hetzner, Regular Performance](https://www.hetzner.com/cloud/regular-performance)). Billing is capped at the monthly price, a powered-off server is still billed, backups are a flat 20% of the server price, and primary IPv4 addresses are billed separately ([Hetzner, billing FAQ](https://docs.hetzner.com/cloud/billing/faq/)). Cloud Firewalls are free ([Hetzner, Firewalls](https://docs.hetzner.com/cloud/firewalls/overview/)). Whether CPX02 fits Node plus Postgres in 1 GB: unverified, measure it first.
- **TLS and DNS:** Caddy gets certificates from Let's Encrypt or ZeroSSL by default. The domain's A/AAAA records should point at the server before Caddy starts, and ports 80 and 443 must be reachable. Certificates and keys go in a data directory that "must be writable and persistent" ([Caddy, Automatic HTTPS](https://caddyserver.com/docs/automatic-https)). A Caddy container in Compose therefore needs a named volume for `/data`.
- **Compose:** `compose.yaml` already runs the app and Postgres with health checks; the README's own HTTPS advice is a proxy in front (`README.md:72`). A `compose.override.yaml` adding Caddy and removing the published `3000` port is the whole change. Do not publish Postgres.
- **Secrets:** a `.env` file on the server (`.env.example`), mode 600. No secret manager.
- **Auto-update:** see section 4.
- **Fit:** simplest to understand and lets the same Compose file be tested as the self-hoster path. All upgrades, patching and backups are manual, and `README.md:90-98` already lists the Watchtower risks.

### C. A fresh VPS running its own Coolify

Coolify's minimum is 2 CPU cores, 2 GB RAM and 10 GB of free disk, and 1 core, 512 MB and 4 GB "can run Coolify but are not recommended". It supports Debian and Ubuntu LTS among others, and the first visitor to the registration page on port 8000 becomes the instance admin, so register straight away ([Coolify, Installation](https://coolify.io/docs/get-started/installation)). On Hetzner that means at least a CPX12-class server (EUR 9.99 to 11.99 above). The result is identical to option A but isolated from production, at the cost of a second Coolify to keep updated. Unverified: how Coolify itself is upgraded.

### D. Fly.io

- **Cost:** shared-cpu-1x is USD 2.19 (256 MB), USD 3.69 (512 MB) or USD 6.70 (1 GB) a month; volumes USD 0.15 per GB-month; outbound traffic USD 0.02 per GB in North America and Europe; a stopped Machine bills only its root filesystem; "Free and Developer plans have no monthly fee" ([Fly.io, Pricing](https://docs.fly.io/about/pricing)). Managed Postgres is Developer USD 4 (shared-1x, 256 MB, 5 GB maximum, no connection pooling), Basic USD 38 (1 GB), Starter USD 72 ([Fly.io, Managed Postgres](https://docs.fly.io/mpg)). Postgres clusters "can't be upgraded in place" across major versions (same page).
- **Image:** `fly deploy --image` uses a prebuilt image regardless of any Dockerfile ([Fly.io, Deploy](https://docs.fly.io/launch/deploy/)). A GHCR public image fits.
- **Redeploy:** a CI job with a deploy token (`fly tokens create deploy`) stored as `FLY_API_TOKEN` ([Fly.io, GitHub Actions](https://docs.fly.io/launch/continuous-deployment-with-github-actions/)). There is no registry-watching feature in the pages read; unverified.
- **TLS and DNS:** `fly certs add`, then A/AAAA or CNAME records; certificates come from Let's Encrypt ([Fly.io, Custom domains](https://docs.fly.io/networking/custom-domain/)).
- **Gotchas:** uploads need a volume (one machine) or `S3_BUCKET`; the smallest Postgres is a 256 MB instance; a `fly.toml` and a Fly account add a second deploy path unlike production's Coolify path.

### E. Railway

- **Cost:** Hobby is USD 5 a month including USD 5 of usage; usage beyond that is RAM USD 10 per GB-month, CPU USD 20 per vCPU-month, volumes USD 0.15 per GB-month, egress USD 0.05 per GB. Hobby volumes are capped at 5 GB; Free is 0.5 GB RAM and 0.5 GB volume ([Railway, Plans](https://docs.railway.com/pricing/plans)).
- **Image auto-update:** the one provider here with a built-in version of what the issue asks for. For mutable tags such as `:latest`, "Railway redeploys when a new image is pushed to that same tag", within a chosen maintenance window (weekends, 02:00 to 06:00 UTC, anytime or custom); only Docker Hub and GHCR are supported, and detection results are "cached for up to a few hours" ([Railway, Image auto updates](https://docs.railway.com/deployments/image-auto-updates)). Automatic volume backups before an update are Pro only (same page).
- **Postgres:** a single node Railway maintains from a template; automated backups are not on by default; failover needs a high-availability conversion; changing the template makes the database "your responsibility" ([Railway, PostgreSQL](https://docs.railway.com/databases/postgresql)).
- **TLS and DNS:** a CNAME plus a TXT record for ownership; a missing TXT gives 404s; Let's Encrypt is issued automatically, usually within an hour; Trial allows 1 custom domain and Hobby 2 per service ([Railway, Domains](https://docs.railway.com/networking/domains/working-with-domains)).
- **Gotcha:** the mutable-tag update means dev follows `:latest` with up to hours of lag and no CI-visible success or failure, unlike the repo's `Deploy` workflow. Whether a redeploy can be triggered from CI for an image service: the page read does not say; unverified.

### F. Render

- **Cost:** web services from USD 7 a month (under 1 CPU, 512 MB); Postgres from USD 6 (256 MB) with 3 days of point-in-time recovery on Hobby workspaces; the Hobby workspace has no fee; bandwidth 5 GB included then USD 0.15 per GB ([Render, Pricing](https://render.com/pricing)). The Free web service spins down after 15 minutes idle and takes about a minute to come back; "Free Render Postgres databases expire 30 days after creation", with deletion after a 14-day grace period ([Render, Free](https://render.com/docs/free)). Free is therefore not usable for a standing dev site.
- **Image:** GHCR is supported with a token for private images; the image must be `linux/amd64`, which the release provides; Render "doesn't cache pulled images" and pulls on every deploy and restart ([Render, Deploy an image](https://render.com/docs/deploy-an-image)).
- **Redeploy:** image-backed services "don't redeploy automatically when a new image is pushed"; a `GET` or `POST` to a secret deploy hook URL starts a deploy, `202` means one is already running, and `imgURL` can pin a tag or digest ([Render, Deploy hooks](https://render.com/docs/deploy-hooks)). The hook URL is a credential. This is the closest match to what `scripts/coolify-deploy.sh` does, with no status polling in the pages read (unverified).
- **Postgres connection:** use the internal URL inside the same region; external connections always use TLS ([Render, Postgres connecting](https://render.com/docs/postgresql-creating-connecting)).

### G. Google Cloud Run plus Cloud SQL

- **Cost:** Cloud Run request-based billing has a free tier of 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month per billing account, then USD 0.000024 per vCPU-second and USD 0.0000025 per GiB-second active ([Google Cloud, Cloud Run pricing](https://cloud.google.com/run/pricing)). Cloud SQL db-f1-micro (0.6 GiB, shared core) is USD 0.0105 an hour (about USD 7.67 a month) and db-g1-small USD 0.035 an hour (about USD 25.55), SSD storage about USD 0.17 per GiB-month, in Iowa; shared-core types "are not covered by the Cloud SQL SLA"; there is no permanent free tier ([Google Cloud, Cloud SQL pricing](https://cloud.google.com/sql/pricing)).
- **Image:** Cloud Run can deploy public GHCR images directly; a remote Artifact Registry repository is recommended for availability ([Google Cloud, Deploying](https://docs.cloud.google.com/run/docs/deploying)).
- **Domains:** the recommended custom-domain route is a global external Application Load Balancer; Cloud Run domain mappings are Preview and "not production-ready" ([Google Cloud, Custom domains](https://docs.cloud.google.com/run/docs/mapping-custom-domains)). The load balancer's own price was not read; unverified.
- **Gotchas:** no persistent disk, so uploads need `S3_BUCKET`; the app runs migrations at start-up, which on a scaling platform means any new instance may migrate; a connection from Cloud Run to Cloud SQL needs its own setup (unverified, not read). The most work for the least gain for a single-user dev site.

## 4. How the dev site follows the image

| Mechanism | How it works | Verified status and gotchas |
|---|---|---|
| CI-triggered redeploy (existing `Deploy` workflow pattern) | After a release moves `:latest`, a job calls the host's API and waits for the result | Already built for Coolify (`.github/workflows/deploy.yml`, `scripts/coolify-deploy.sh`), including a 429 retry and a post-deploy version check (`scripts/check-deployed-version.sh`). Failures open a Bug via `report-failure.yml`. For dev, add a second target, or set `COOLIFY_APP_UUID` per environment |
| Coolify API or webhook | `POST` with a bearer token that has the Deploy permission | [Coolify, GitHub Actions](https://coolify.io/docs/applications/ci-cd/github/actions) |
| Render deploy hook | `GET` or `POST` to a secret URL | [Render, Deploy hooks](https://render.com/docs/deploy-hooks) |
| Fly deploy token | `flyctl deploy --image` from CI | [Fly.io, GitHub Actions](https://docs.fly.io/launch/continuous-deployment-with-github-actions/) |
| Railway image auto-update | Platform polls GHCR and redeploys on a changed tag, within a window | [Railway, Image auto updates](https://docs.railway.com/deployments/image-auto-updates); lag of hours |
| Watchtower on a Compose host | A container with the Docker socket pulls and restarts labelled containers | README documents it (`README.md:90-115`). The upstream README says "We do not recommend using Watchtower in a commercial or production environment", is positioned for homelabs and local dev, and mounts `/var/run/docker.sock` ([nicholas-fedor/watchtower README](https://github.com/nicholas-fedor/watchtower)). The default poll interval and an HTTP update trigger could not be confirmed from the upstream docs I could reach (the docs site served redirects and a 404), so the "once a day" claim in `README.md:115` is **unverified** here. A dev site is the lowest-risk place to use it, since the cost of no rollback is a broken dev site |
| A manual pick | Set `MYVGC_VERSION` (`compose.yaml:7`) or the image tag in the platform, redeploy by hand | Safe, stale, and easy to forget |

### Which image should dev follow?

Both choices are coherent; the trade-offs are:

- **`:latest`** (every merge, ADR 43). Dev is always the newest main, and so is production, if production also follows `:latest`. If both follow it, dev is not a staging site: nothing reaches dev that is not about to reach production minutes later. It exercises migrations on a separate database first only if dev deploys earlier than production, which needs the workflow to order them (dev first, then production on success), or a delay.
- **A manual pick or an explicit version tag.** Dev can be held on a version to reproduce a bug or demonstrate a specific change, and production can follow `:latest`. It does not catch a bad migration unless someone moves it forward before the merge, and only released builds can be picked.
- **Not possible today:** a dev site showing an unmerged pull request, because images are built from version tags only (`.github/workflows/release.yml:13`). A pre-release tag (`v0.5.0-rc.1`) builds an image without moving `latest` (`.github/workflows/release.yml:127`), so pushing one is the existing way to publish a candidate for dev to follow, and Coolify, Render's `imgURL` and a Compose `MYVGC_VERSION` can all point at it. Whether `Deploy` ignores pre-release tags: yes, it deploys only for a tag without a pre-release suffix (`.github/workflows/deploy.yml` header comment), so a pre-release would not redeploy production by mistake.

## 5. Gotchas that apply to every option

- **Migrations and overlap.** ADR 35's add-or-widen rule exists because Coolify overlaps old and new containers; a platform that stops the old container first (Compose, Watchtower) has no overlap, but a failed start leaves the database one migration ahead of the older image (`docs/adr/0035-migrations-keep-the-previous-release-working.md:12-14,30-31`).
- **Dev data is disposable; production data is not.** Do not copy a production dump into dev without deciding what personal data (accounts, Teams) that puts in a less guarded place. The README documents `pg_dump` backup and restore (`README.md:116-140`).
- **`APP_URL` must match the address typed in the browser**, or log-ins fail (`.env.example`). Behind a proxy that terminates TLS, it must be the public `https://` address.
- **A second environment means a second set of secrets** to rotate: `BETTER_AUTH_SECRET`, the database password, the platform deploy token and, if used, the Anthropic key.
- **Indexing and access.** Whether dev should be blocked from search engines or put behind an access layer is not decided anywhere in the repo.
- **Cost of a leaked Anthropic key.** Image reads "cost money on that key's account" (`.env.example`). On a public dev URL with open signups, anyone could spend it; use `TEAM_READER_DAILY_LIMIT` or leave it unset.
- **A new `deploy.yml` step touches a risky path.** `.github/` changes need the maintainer's `approved` label (ADR 43 consequences), and `docs/wiki/shipping-flow.md` says what to record.

## 6. Recommendation

1. **If production runs on Coolify (as the repo plans), put dev there too** as a second Docker Image application plus its own PostgreSQL resource, at `https://dev.myvgc.app`. It adds no server cost, gives automatic Let's Encrypt, reuses the redeploy API and the rolling-update behaviour ADR 35 was written for, and needs only a second app UUID in the existing workflow. Keep the dev app off any published host port so rolling updates stay on.
2. **If the maintainer wants dev fully isolated from production** (or production does not exist yet), use a small VPS on Hetzner. Run Coolify on it if two CPU cores and 2 GB are acceptable (option C, about EUR 10 to 12 a month), or Compose plus Caddy with Watchtower on a CPX02 (option B, about EUR 5.50 to 6.50) which also exercises the self-hoster path in the README.
3. **Follow `:latest` on dev, deployed before production.** Failing that, follow `:latest` and accept that dev is a smoke test, not a gate. A pre-release tag is the existing way to show a candidate.
4. Of the managed platforms, Railway is the only one with built-in image following, Render's free tier does not last, Fly's smallest Postgres is tiny, and Cloud Run plus Cloud SQL costs the most effort. None beats option A or B for one maintainer with a Coolify plan already.
5. **Leave `ANTHROPIC_API_KEY` unset on dev at first**, set `ALLOW_SIGNUPS=false` after the maintainer's account exists, and mark dev as not for real data.

## 7. Open questions for the maintainer

1. **Where does production run, or will it?** The repo names Coolify but not the machine, nor whether #635 is done. The answer chooses between options A and C or B.
2. **Share the production server, or isolate dev?** Cost (A) against blast radius (C, B).
3. **Which image does dev follow, `:latest` or a manual pick?** And should dev deploy before production, which needs the `Deploy` workflow to run two targets in order? (Changing `.github/` needs the `approved` label.)
4. **Who may use dev?** Open signups, one account, or an access layer in front. Should it carry a visible "dev" marker and a `noindex` rule? Neither exists today as far as I found.
5. **Should dev read images** (an Anthropic key with a daily limit), or stay off?
6. **Uploads:** disk volume or an S3-compatible bucket? The volume is simplest on Coolify and Compose.
7. **Backups on dev:** none (rebuildable), or Coolify's scheduled `pg_dump`?
8. **DNS:** where is `myvgc.app` registered and who runs its DNS? This note did not check, and the name appears nowhere in the repo.

### Is an ADR warranted?

Probably one short ADR, yes, but only for the part that is a lasting rule: **which image the dev site follows and whether it deploys ahead of production**. That changes the release and deploy flow that ADR 35, ADR 37 and ADR 43 describe. The choice of host is operational, not a rule the code depends on, and belongs in a `docs/wiki/` page (the issue itself says deploy steps eventually go there). If dev simply mirrors production's pattern (`:latest`, same workflow, a second app UUID), the amendment can be a single line under ADR 43's consequences instead of a new ADR. The maintainer decides which.
