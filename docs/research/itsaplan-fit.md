# Can It's a Plan, self-hosted, do what we use Linear for?

Checked 2026-11-28 for the tracker move (GitHub issue #512, part of the map #504). The sources are It's a Plan's repository ([croffasia/itsaplan][repo]) at commit [`612ff8a`][commit] (2026-11-28, just after v1.13.0): its README, `docs/`, CHANGELOG, release notes, and the source of the API (`apps/api`), the web app (`apps/web`) and the database schema (`packages/db`). Prices come from itsaplan.dev/pro, Railway's pricing page and Hetzner's cloud pages, read the same day. Nothing was installed or run. Where reading the source couldn't settle a point, the row says **needs a test install**.

Source links point at files at that commit. `schema` means [`packages/db/src/schema/app.ts`][schema].

## Summary

- **Every `Tracker` method works on the free AGPL Community edition**, over a REST API with personal API keys (OpenAPI reference, 1,200 requests a minute per key). Blocked-by is directional in the API, comments and descriptions are Markdown, and files upload through the API with a public, unguessable raw URL to embed.
- **The GitHub link is native and free, and it's the closest match to Linear of the three candidates.** A repository webhook to `<API_URL>/webhooks/git/<id>` links a PR to its issue from the branch name or the title and body. A closing word ("Closes", "Fixes", "Resolves", and others) moves the issue to the completed column when the PR merges into the default branch, and "Related to" and "Part of" only link. The word list copies Linear's.
- **The gaps are small, and the Factory already works around most of them:**
  - Subtasks have no manual order. They come back in issue-number order (creation order), and `/to-tickets` creates them in order.
  - The API has no branch-name field. The web app's "Copy branch name" builds `handle/key-n-title-slug` in the browser, Linear's shape, and the Factory can build the same string.
  - Label groups exist, but none is single-choice. `setAgentLabel` already drops the group's other labels in code.
  - Relations (blocks, relates, duplicates) only join issues of the **same project**. That's fine with one MyVGC project.
- **Nothing we need is Pro.** Pro ($240 a year now; from 2026-12-05 the same price is called "Team", and "Pro" becomes $500 a year) adds agent workflows, schedules on issue events, AI budgets, SSO per workspace, audit log, public forms, and Jira/Asana import. None of these is on our checklist. The Linear importer is in the open-source code.
- **Hosting is the cost.** Six containers: Postgres, RustFS (S3 storage), api, worker, web (Next.js), and an optional Telegram bot. It needs HTTPS on a domain: the session cookie is `Secure`, and only `http://localhost` in Chrome or Firefox gets around that. The cheapest options:
  - **The Mac:** $0. Use it on `localhost`, and send only `/webhooks/git/*` (and `/attachments/*/raw` for PR images) out through a named Cloudflare Tunnel, which needs a domain on Cloudflare.
  - **A Hetzner CX23** (2 vCPU, 4 GB): €5.99 a month, plus about €1.20 for backups.
  - **Railway:** at least $5 a month, with six services likely $10–20 in usage.
- **The maturity risk is real.** The repo was created 2026-07-14. It has 30 releases since 2026-07-27 (v1.0.0 on 2026-09-15, about one a week), and one person wrote most of it (croffasia: 426 commits; next 62). Releases sometimes remove API paths (v1.6.0 removed `POST /projects`), so the Factory's version would need pinning (`VERSION=1.13`) and a release-note check on each upgrade. Upgrades are `docker compose pull && up -d`, and every migration takes a database dump first. Data comes out through a JSON project export (states, labels, cycles, issues with comments and relations) and through Postgres itself.

## Checklist

Verdicts: **native** (Community, as is), **workaround** (Community, with the named work), **Pro** (with the feature), **not possible**, **needs a test install**.

### The Factory's `Tracker` interface (`factory/src/ports.ts`)

| Item | Verdict | How on It's a Plan | Source |
| --- | --- | --- | --- |
| Get an issue by its identifier | Native | `GET /projects/:projectKey/issues/:sequenceNumber` (such as `DEV` and `42`), or `GET /issues/:issueId` by database id. An issue moved from another project keeps its old key as an alias (`issue_key_alias`). Descriptions are Markdown ("Plain text or markdown") | [issues/index.ts][issues-index] (routes at lines 586, 730), [issues/model.ts][issues-model] line 509, [schema][schema] `issueKeyAlias` |
| Its direct sub-issues | Native | Subtasks are issues with `parent_id`, nesting up to 8 levels, in the same project. `GET /issues/:issueId` returns `subtasks`, or list with `?parentId=` | [schema][schema] `issue.parentId`, [issues/subtasks.ts][subtasks], [issues/model.ts][issues-model] (`listIssuesQuery.parentId`) |
| …in a manual order | Workaround | Siblings have no order of their own: `listSubtasks` sorts by `sequenceNumber`. The issue's `position` is its place within its board **column**, which a status change moves. Workaround: order tickets by issue number (creation order, which `/to-tickets` controls), or keep the order in the spec's description. Whether the subtask list in the UI can be dragged is unclear: **needs a test install** | [issues/subtasks.ts][subtasks] line 39, [issues/model.ts][issues-model] (`position: "Position in the column"`) |
| Each sub-issue's status, with a type | Native | Statuses are project columns, each with a `state_type` of `backlog`, `unstarted`, `started`, `completed` or `canceled`: Linear's five, without `triage` (the Linear importer maps Triage to Backlog). An issue carries `columnId`, and the project's columns give the type | [schema][schema] `projectColumn` (check constraint), [importing-from-linear.md][import-linear] |
| Blocked-by issues, with their statuses | Native | One `issue_link` row of kind `blocks`, from source to target. `GET /issues/:issueId` returns `links`, each with `kind`, `direction` (`outward`/`inward`) and the other issue's `columnId`, so an inward `blocks` is a blocker with its status, in one call. `?blocked=true` lists issues with an open blocker. Creating takes `blocks` or `blocked_by` | [schema][schema] `issueLink`, [issues/model.ts][issues-model] (`IssueLinkResponse`, `issueLinkKind`, `blocked`), [issues/links.ts][links] |
| Set status (Todo, In Progress, In Review) | Native | `PATCH /issues/:issueId` with `columnId`. Columns are named per project, so add "In Review" with type `started`. A column can carry a WIP limit, off by default | [issues/index.ts][issues-index] line 775, [schema][schema] `projectColumn` |
| Single-choice label group (Agent: `ready-for-agent` / `needs-human`) | Workaround | Label groups exist (`label_group`, one level), but the schema has no single-choice flag, and `/projects/:key/issues/bulk/labels` and `PATCH` take any set. The Factory already keeps the group single-choice in `setAgentLabel` (drop the group's labels, add one) | [schema][schema] `labelGroup`, `label`, [labels/index.ts][labels] |
| Comment, and read comments | Native | `POST /issues/:issueId/comments` with a Markdown `body` (and `replyToId` for threads). Read with `GET /issues/:issueId/feed`, comments and change-log entries newest first, paged by cursor: the Factory keeps the `comment` entries and sorts them oldest first | [issues/index.ts][issues-index] lines 1549, 1645, [schema][schema] `issueActivity` |
| Issues related to one, either side | Native | The same `links` array: one row per relation, read from both ends with `direction`. `relates`, `duplicates` and `blocks` all appear | [schema][schema] `issueLink` comment, [issues/model.ts][issues-model] `IssueLinkResponse` |
| Create an issue with one label in the same project, and relate it | Native | `POST /projects/:projectKey/issues` (title, Markdown description, label ids), then `POST /issues/:issueId/links` with `relates`. Both ends must be in one project, which ours are | [issues/index.ts][issues-index] lines 477, 1115, [issues/links.ts][links] lines 214–267 |

### Branch and PR linking

| Item | Verdict | How on It's a Plan | Source |
| --- | --- | --- | --- |
| Suggested branch name per issue | Workaround | The API has no branch field. The web app's **Copy branch name** builds it in the browser: `<email handle>/<key-n>-<title slug up to 50 chars>`, such as `jobanmendpara/dev-42-add-the-thing`, Linear's shape. The Factory builds the same string | [web issuePrompt.ts][branch-name], [web en/issue.json][web-messages] |
| PR links its issue from the branch name or title | Native | A repository webhook (GitHub, GitLab, Gitea, Forgejo, Bitbucket) to `<API_URL>/webhooks/git/<id>`, checked with the project's secret. A key at the start of the branch or after a `/` (`jobanmendpara/dev-42-…`) links the branch and then the PR, and so does a key after a magic word in the title or body. A PR opened links every issue it names, and can move issues still in backlog/unstarted to a set column. Optional link-back comment on the PR | [git/magic-words.ts][magic], [git/handler.ts][handler], [self-hosting.md: git webhooks][self-hosting] |
| "Closes X" closes the issue on merge | Native | Closing words: close(s/d/ing), fix(es/ed/ing), resolve(s/d/ing), complete(s/d/ing), implement(s/ed/ing). On merge into the **default branch**, each named issue goes to the configured (or first completed) column, once none of its other PRs is open. Only keys of the webhook's own project count | [git/magic-words.ts][magic], [git/handler.ts][handler] |
| "Related to X" stays safe | Native, with one catch | "related to", "relates to", "part of", "ref(s)", "references", "contributes to", "toward(s)" only link. "skip X" or "ignore X" removes the link. The same catch as Linear: the match is on the word right before the key, so "doesn't close X" closes X, and so does **"implements X"**. Our `CLAUDE.md` rule carries over, with "implement" added to the words never to put before a key | [git/magic-words.ts][magic] |

### Workflow

| Item | Verdict | How on It's a Plan | Source |
| --- | --- | --- | --- |
| Labels: Feature, Bug, Improvement, Refactor, Chore, Decision, `spec`, `signed-off`, `wayfinder:*` | Native | Project labels, unique by name in the project, optionally in a group. The Linear importer creates every label of the team, naming a grouped label `group/label` (`Agent/ready-for-agent`), which may want renaming afterwards. Issue types (per project) could replace the kind labels, but don't have to | [schema][schema] `label`, `issueType`, [importing-from-linear.md][import-linear] |
| Projects | Native | Projects belong to teams. Community allows one workspace per person, and unlimited workspaces is Pro. One workspace is all we need | [README: Pro edition][readme], [itsaplan.dev/pro][pro] |
| Image uploads in issues and comments through an API (today `scripts/linear-put.ts`) | Native | `POST /issues/:issueId/attachments`, multipart with one `file` field, or `…/attachments/import` with a URL or base64. Each file gets a public, unguessable `/attachments/:publicId/raw` URL "so it works in `<img>` tags and can be fetched by external services", so it can go in Markdown in a comment or a PR body. 25 MB a file by default (god mode allows up to 10 GB), 50 GB a project. On GitHub the images show only while `API_URL` (or that one route) is public | [attachments/index.ts][attachments] lines 105–330, [drizzle 0046 seed][storage-seed], [god/model.ts][god-model] line 235 |
| An MCP server or CLI agents can use | Native | A built-in MCP server at `<API_URL>/mcp`, made from the same API routes (`mcpTool('add_comment')` and others): personal API keys, or OAuth over HTTPS. Also `@itsaplan/runner` (Apache-2.0), which hands assigned issues to Claude Code and others. We'd use neither from the Factory, but the skills can use MCP | [apps/api/src/mcp][mcp], [self-hosting.md: where the api lives][self-hosting], [README][readme] |
| Moving issues from Linear | Native, with filtering | The Linear importer (Community, in the AGPL code) brings over issues, states, labels, cycles, comments with threads and authors, parents, **blocks/related/duplicate relations in their direction**, and files uploaded in descriptions and comments. It adds an `Imported from Linear: DEV-N` line to each issue. One job imports one Linear project, with every issue, closed ones too. Moving only open issues means archiving or deleting the closed ones afterwards (or an API script). The importer waits out Linear's rate limit. Estimates, history and documents don't come over | [importing-from-linear.md][import-linear], [import-export/linear.ts][import-linear-src] |
| Getting data back out | Native | `GET /projects/:projectKey/import-jobs/export`: a JSON snapshot of states, labels, cycles and issues with comments and relations, named rather than by id. Attachments stay in RustFS (a `tar` of the volume). And it's our own Postgres | [import-export/index.ts][export-route] line 155, [import-export/export.ts][export] |

### API

| Item | Verdict | How on It's a Plan | Source |
| --- | --- | --- | --- |
| Auth for a bot identity like `myvgc-factory` | Native | Personal API keys act as their user. An AI agent is a project member backed by a hidden bot user, which owns its own API key. An **external agent** "needs only a name and username and a key", and comments it writes are authored by that bot user. So a `myvgc-factory` agent with its own key comments and moves issues as itself, with permissions set by its project role. Agents are Community. Whether an agent key reaches every REST route the Factory needs (moving issues, labels, links) beyond the runner feed: **needs a test install** | [schema][schema] (`aiAgent` comment), [issues/index.ts][issues-index] line 1643, [agents/runner-auth.ts][runner-auth] |
| Rate limits for a polling Run | Native | 1,200 requests a minute per API key by default, adjustable in god mode (0 turns it off), with `429` and `Retry-After`. `getSubIssues` costs about 1 + N calls (the parent's subtasks, then one `GET /issues/:id` per ticket for links and labels), so a 20-ticket spec is about 21 calls | [self-hosting.md: API key rate limit][self-hosting] |

## Hosting

The stack is six containers from `docker-compose.yml`: `postgres:17-alpine`, `rustfs/rustfs:1.0.0` (S3 storage for attachments), and `itsaplan-api`, `-worker`, `-bot` (Telegram, can be left off) and `-web` (Next.js with server rendering), from GHCR ([docker-compose.yml][compose], [self-hosting.md][self-hosting]). Neither the docs nor the Helm chart give RAM or CPU numbers (`resources: {}`; the only hint is a commented-out 256 MiB request and 512 MiB limit per service) ([values.yaml][helm-values]). Five Node/Bun-class services plus Postgres probably fit in 2–4 GB. **Needs a test install** for the real figure.

Two constraints shape every option:

- **HTTPS on a domain.** The session cookie is `Secure`, so sign-in over plain HTTP silently fails, except on `http://localhost` in Chrome and Firefox (not Safari) ([self-hosting.md][self-hosting]). Railway's `*.up.railway.app` names don't work either: they're on the Public Suffix List, so you need a domain of your own ([railway.md][railway]).
- **GitHub's webhooks have to reach `/webhooks/git/*`.** `GIT_WEBHOOK_BASE_URL` lets an otherwise private instance send just that route out on a public hostname ([self-hosting.md: git webhooks on a private instance][self-hosting]). PR images need `/attachments/*/raw` public too.

| Option | Monthly cost | Webhooks reach it? | Notes | Source |
| --- | --- | --- | --- | --- |
| The Mac, used on `localhost`, with a named Cloudflare Tunnel for `/webhooks/git/*` and `/attachments/*/raw` | $0 (plus a domain on Cloudflare, about $10 a year if we don't have one) | Only while the Mac is awake. A missed delivery waits for a manual redelivery from GitHub, which v1.13.0 handles | Docker Desktop on the Mac. No access from the phone unless the app goes through the tunnel too. A Quick Tunnel (`trycloudflare.com`, no account) changes hostname on every start, so it can't hold a GitHub webhook URL. Backups are ours (the `db-backups` volume, plus Time Machine) | [self-hosting.md][self-hosting], [Cloudflare Quick Tunnels][cf-quick], [CHANGELOG 1.13.0][changelog] |
| Hetzner CX23 (2 vCPU, 4 GB, 40 GB) with Caddy | €5.99 plus about €1.20 for Hetzner backups (20%) | Always | Cheapest always-on option. The Cost-Optimized page showed every plan as "currently unavailable" that day. CPX22 in Helsinki (2 vCPU, 4 GB) is €16.99. Pro's Fast Deploy automates this setup, but Community is set up by hand | [Hetzner cost-optimized][hetzner-co], [Hetzner regular][hetzner-rp], [README][readme] |
| Railway template | Hobby $5 a month, which includes $5 of usage. Usage is about $10 per GB of RAM and $20 per vCPU a month, so six services likely cost $10–20 | Always | One click, secrets generated, auto-updates on `latest` from 02:00–06:00 UTC. The template runs the **Pro images**, which run as Community without a key. Needs our own domain | [railway.md][railway], [Railway pricing][railway-pricing] |
| Coolify | The cost of the server under it (as Hetzner above) | Always | `docker-compose.coolify.yml` is provided. Building from source on Coolify "takes longer and needs more memory than pulling" | [coolify.md][coolify] |

**Backups and upgrades.** An upgrade is `git pull && docker compose pull && docker compose up -d`. `VERSION` pins an exact release, a minor line (`1.13`) or a major line. The one-shot `migrate` service dumps the database into the `db-backups` volume before applying migrations, refuses to go on if the dump fails, and keeps the dumps 30 days. Attachments live in the RustFS volume, backed up with one `tar` command ([self-hosting.md: updating][self-hosting]). Ongoing backups beyond the pre-migration dump are ours to set up (a nightly `pg_dump` plus the volume). **Telemetry** is on by default (one snapshot a day): set `TELEMETRY_DISABLED=1` ([TELEMETRY.md][telemetry]).

## Maturity

| Signal | Finding | Source |
| --- | --- | --- |
| Age | Repo created 2026-07-14. Four and a half months old | [GitHub API: repo][repo] |
| Release cadence | 30 releases from v0.4.0 (2026-07-27) to v1.13.0 (2026-11-24). v1.0.0 on 2026-09-15, then a minor every 4–10 days. release-please writes the CHANGELOG | [releases][releases], [CHANGELOG.md][changelog] |
| Breaking changes | Flagged in release notes under "Breaking changes", including API paths: v1.0.0 grouped projects into teams, v1.6.0 removed `POST /projects` and the `create_team_project` MCP tool, v1.7.0 and v1.8.0 had breaking sections too. The self-hosting guide tells API users to read release notes for removed paths. The Factory's version should pin a minor and check notes before each bump | [releases][releases], [self-hosting.md: updating][self-hosting] |
| Maintainers | One main author: croffasia (Andrii Poluosmak, the copyright holder) with 426 commits. Next are 62, 36 and 22 commits, then a long tail. Contributors sign an ICLA, and a commercial licence is offered, so the code has one owner who can relicense. 2,735 stars, 55 open issues and 25 open PRs on 2026-11-28 | [contributors][contributors], [README: license][readme], [ICLA.md][icla] |
| Pricing drift | Pro changes on 2026-12-05 (Team $240 a year, Pro $500 a year). Licences bought before then keep $240 at renewal. The Community feature list in the README is what we rely on, and none of it is marked to move | [itsaplan.dev/pro][pro], [README][readme] |
| Data export | JSON project export, plus direct Postgres and the S3 volume. AGPL source, so a fork or a frozen version stays possible if the project stalls | [import-export/export.ts][export] |

## What we'd pay for

Nothing on the checklist needs Pro. Our money goes on hosting: $0 on the Mac (plus a domain if we lack one), about €7 a month on Hetzner, or $10–20 a month on Railway. Pro ($240 a year) would only buy agent workflows, schedules on issue events and Fast Deploy, none of which the Factory uses.

## Open questions (need a test install)

1. Can an external agent's API key call every REST route the Factory uses (move a column, set labels, create links and issues), or only the runner feed?
2. Can subtasks be dragged into an order in the issue page, and does any field keep it?
3. How much RAM and CPU does the stack use when idle and under a Run?
4. Does a PR body's Markdown image that points at `/attachments/:publicId/raw` render on GitHub through Camo, given its `Content-Type` and caching headers?

## Sources

[repo]: https://github.com/croffasia/itsaplan
[commit]: https://github.com/croffasia/itsaplan/tree/612ff8a9a2be9f1b45b787e8bd5e348df361d875
[readme]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/README.md
[schema]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/packages/db/src/schema/app.ts
[issues-index]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/issues/index.ts
[issues-model]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/issues/model.ts
[subtasks]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/issues/subtasks.ts
[links]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/issues/links.ts
[labels]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/labels/index.ts
[attachments]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/attachments/index.ts
[storage-seed]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/packages/db/drizzle/0046_seed_storage_settings.sql
[god-model]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/god/model.ts
[magic]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/git/magic-words.ts
[handler]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/git/handler.ts
[branch-name]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/web/src/features/issue/utils/issuePrompt.ts
[web-messages]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/web/messages/en/issue.json
[mcp]: https://github.com/croffasia/itsaplan/tree/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/mcp
[runner-auth]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/agents/runner-auth.ts
[import-linear]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/docs/importing-from-linear.md
[import-linear-src]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/import-export/linear.ts
[export-route]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/import-export/index.ts
[export]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/apps/api/src/modules/import-export/export.ts
[self-hosting]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/docs/self-hosting.md
[railway]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/docs/railway.md
[coolify]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/docs/coolify.md
[compose]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/docker-compose.yml
[helm-values]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/charts/itsaplan/values.yaml
[telemetry]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/TELEMETRY.md
[icla]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/ICLA.md
[changelog]: https://github.com/croffasia/itsaplan/blob/612ff8a9a2be9f1b45b787e8bd5e348df361d875/CHANGELOG.md
[releases]: https://github.com/croffasia/itsaplan/releases
[contributors]: https://github.com/croffasia/itsaplan/graphs/contributors
[pro]: https://itsaplan.dev/pro
[railway-pricing]: https://railway.com/pricing
[hetzner-co]: https://www.hetzner.com/cloud/cost-optimized/
[hetzner-rp]: https://www.hetzner.com/cloud/regular-performance/
[cf-quick]: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/

- Repository at `612ff8a`: [README][readme], [schema][schema], API modules ([issues][issues-index], [issue models][issues-model], [subtasks][subtasks], [links][links], [labels][labels], [attachments][attachments], [git magic words][magic], [git handler][handler], [agents runner auth][runner-auth], [import/export][export-route], [export][export], [Linear import][import-linear-src], [god settings][god-model], [MCP][mcp]), web ([branch name][branch-name], [messages][web-messages]), [storage seed][storage-seed].
- Repository docs: [self-hosting][self-hosting], [Railway][railway], [Coolify][coolify], [importing from Linear][import-linear], [telemetry][telemetry], [ICLA][icla], [CHANGELOG][changelog], [docker-compose.yml][compose], [Helm values][helm-values].
- GitHub: [repo][repo], [releases][releases], [contributors][contributors].
- Pricing: [It's a Plan Pro][pro], [Railway][railway-pricing], [Hetzner cost-optimized][hetzner-co], [Hetzner regular performance][hetzner-rp].
- Cloudflare: [Quick Tunnels][cf-quick].
