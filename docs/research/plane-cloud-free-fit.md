# Can Plane Cloud's free plan do what we use Linear for?

Checked 2026-11-28 for the tracker move (GitHub issue #506, part of the map #504). The sources are Plane's pricing page, its product docs (docs.plane.so) and its API reference (developers.plane.so, API v2), each read on that date. Plane's docs pages are served as Markdown when `.md` is added to the URL, and that is how they were read. Nothing was tried against a live Plane workspace.

## Summary

- **The Factory's `Tracker` interface fits the free plan.** Every method has a free REST API v2 equivalent: work item lookup by `PROJ-N`, children by `parent_id`, states with a group (`backlog`/`unstarted`/`started`/`completed`/`cancelled`), `blocked_by` dependencies, labels, comments and `relates to` relations. The API docs for relations and dependencies say they "work on every plan".
- **The gap is GitHub.** Plane's GitHub integration (PR linking, moving a work item when its PR merges) is **Pro only: $6 per seat per month billed yearly, $8 monthly**. On the free plan nothing links a PR to a work item or closes one on merge. The workaround is ours to build: a GitHub Actions workflow that reads `Closes PROJ-N` from a merged PR's body and sets the state through the API. It costs $0.
- **Plane has no closing keywords anyway.** Even on Pro, the integration matches `[PROJ-N]` in brackets (moves the state with the PR) and a bare `PROJ-N` (link only). There's no "Closes"/"Fixes" parsing. So "Related to X" is safe on both plans, and with our own workflow we choose the keywords.
- **Smaller frictions on free:**
  - Comments and descriptions are HTML only (`comment_html`, `description_html`), not Markdown. The Factory has to convert both ways.
  - The API has no suggested branch name. The app's "Copy branch name" gives `display-name/PROJ-N`, and the Factory can build that string itself.
  - Sub-work items have no ordering of their own. A work item's `sort_order` is its manual position on the project's boards and is read-only through the API.
  - Label groups exist (one level deep), but nothing makes a group single-choice. The Factory already enforces that in code.
  - Files are capped at 5 MB each on free (100 MB on paid plans).
  - The rate limit is 60 requests a minute per API key.
- **Not needed, but paid:** work item types and custom properties (Pro), the workspace Wiki (Pro), work item and page templates (Pro), timeline dependency connectors (Pro), custom relation types (Enterprise Grid), Plane AI and its agents (Pro and up).
- **Linear importer: free**, but it brings over only parent–child relations. Linear's blocking relations come over as plain links, not dependencies, so they'd need re-creating by a script.

## Free plan limits

| Limit | Free plan | Source |
| --- | --- | --- |
| Price | $0 | [Pricing][pricing] |
| Seats | 12 users. On free, Guests and pending invitations count toward the 12 | [Pricing][pricing], [Billing: free plan seat limits][billing] |
| Projects | No limit stated ("Projects: Yes") | [Pricing][pricing] |
| Work items | No limit stated ("Work Items: Yes") | [Pricing][pricing] |
| Storage | No total stated anywhere | Pricing and docs searched, none found |
| File size | 5 MB per file. "On Plane Cloud, paid plans can attach files up to 100 MB" | [Work item details: attach a file][details] |
| API | REST API v2 with no plan badge. A feature off the plan answers `402 payment_required` | [API v2 intro][v2intro], [Errors][errors] |
| Rate limit | 60 requests a minute per API key (v1 docs), with `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers. v2 gives no number: each token class has its own bucket, and a `429` carries `Retry-After` | [API v1 intro: rate limiting][v1intro], [v2 errors: rate limiting][errors] |
| Integrations | GitHub, GitLab, Slack, Sentry and Draw.io are all "No" on free | [Pricing][pricing] |
| Importers | Jira, Linear, Asana, ClickUp and CSV are "Yes" on free. Confluence and Notion are "No" | [Pricing][pricing] |
| Trial | A new Cloud workspace starts with a 14-day Business trial and drops to free when it ends, with no card needed | [Billing: free trial][billing] |

## Checklist

Verdicts: **native** (free, as is), **workaround** (free, with the named work), **paid** (plan and price), **not possible**.

### The Factory's `Tracker` interface (`factory/src/ports.ts`)

| Item | Verdict | How on Plane | Source |
| --- | --- | --- | --- |
| Get an issue by its identifier | Native | `GET /api/v2/workspaces/{slug}/work-items/{identifier}/` takes `PROJ-142` (read-only route). Writes need the project-scoped route, which also accepts `PROJ-142` | [Work items overview][wi], [Get by identifier][wi-ident] |
| Its direct sub-issues | Native | List work items with `?parent_id=<uuid>`. Sub-work items are free (no plan badge) and may sit in another project | [List work items][wi-list], [Work item details: sub-work items][details] |
| …in a manual order | Workaround | Work items have no order among siblings. `sort_order` is "the work item's manual position on boards", `?order_by=sort_order` sorts by it, and it is "read-only through the API". Workarounds: order the children by `sort_order` (set by dragging on the project board), or by `sequence_id` (creation order, as `/to-tickets` creates them), or keep the order in the spec's description | [Work items overview: `sort_order`][wi] |
| Each sub-issue's status, with a type | Native | `state_id`, with `?expand=state`. Every state belongs to one of five groups: `backlog`, `unstarted`, `started`, `completed`, `cancelled`. Linear's `triage` maps to Plane's system Triage state, which is for Intake only | [States overview][states-api], [Work item states][states] |
| Blocked-by issues, with their statuses | Native | Dependencies API: `GET …/work-items/{id}/dependencies/` returns `blocked_by` and `blocking` lists of ids. Then one read per blocker for its state. "Blocked by and Blocking are always available", and "the API accepts all six types on every plan" | [Dependencies overview][deps], [Work item details: dependencies][details] |
| Set status (Todo, In Progress, In Review) | Native | PATCH the work item with `state_id` (or the human input `state`, the state's name). A project starts with Backlog, Todo, In Progress, Done and Cancelled. Add "In Review" to the Started group | [Work items overview: human-readable inputs][wi], [Work item states][states] |
| Single-choice label group (Agent: `ready-for-agent` / `needs-human`) | Workaround | Labels nest one level under a parent (`parent_id` in the API), but a work item "can carry as many labels as you need", so a group isn't single-choice. The Factory already does this in code (`setAgentLabel` drops the group's other labels), so the same logic carries over | [Work item labels: group labels][labels], [Labels API overview][labels-api] |
| Comment, and read comments | Workaround | `POST`/`GET …/work-items/{id}/comments/`, native. But the body is `comment_html` ("The comment body, as HTML. This is the field you write"), and the API has no Markdown field. The Factory writes Markdown, so it has to convert to HTML on write. On read, `comment_stripped` gives plain text, or the HTML can be converted back to Markdown | [Comments overview][comments] |
| Issues related to one, either side | Native | `GET …/work-items/{id}/relations/` returns a map keyed by label (`relates to`, `duplicate`, …). Symmetric relations list each other, so either side is covered. Blocking is a separate dependencies map, so read both when "a relation of any kind" is wanted | [Relations overview][relations] |
| Create an issue with one label in the same project, and relate it | Native | `POST …/projects/{project_id}/work-items/` with `labels` (names) or `label_ids`, then `POST …/relations/` with the `relates to` definition and a `direction`. Descriptions are `description_html`, so the same Markdown conversion applies | [Create a work item][wi-create], [Relations overview][relations] |

### Branch and PR linking

| Item | Verdict | How on Plane | Source |
| --- | --- | --- | --- |
| Suggested branch name per issue | Workaround | The app's **Copy branch name** gives `display-name/PROJ-N` (such as `sarah/WEB-142`). The API has no branch field, so the Factory builds the name itself (such as `jobanmendpara/myvgc-12-<slug>`) | [Work item details: copy the branch name][details], [Work items overview][wi] |
| PR links its issue from the branch name or title | Paid (Pro, $6/seat/mo yearly or $8 monthly) | The GitHub integration page carries a Pro badge. `[WEB-344]` in a PR title or description links the PR and moves the state on PR events. A bare `WEB-344` only links. Branch and commit activity on the work item ("Development") is also Pro. **Free workaround:** a GitHub Actions workflow that adds the PR as a work item link (`work-item-links` API) | [GitHub integration][github], [Pricing][pricing] |
| "Closes X" closes the issue on merge | Paid (Pro), and not keyword-based | Pro's PR state mapping moves bracketed `[PROJ-N]` items to a mapped state on Merged. Plane doesn't parse Closes/Fixes. **Free workaround:** an Actions workflow on `pull_request` closed-and-merged that parses `Closes PROJ-N` and PATCHes the state to Done, with an API key in a repo secret | [GitHub integration: reference formats][github] |
| "Related to X" stays safe | Native | No Plane keyword parsing exists. On Pro, a bare ID only links, and a bracketed ID moves state whatever the word before it. With our own workflow, only the words we choose close anything | [GitHub integration: reference formats][github] |

### Workflow

| Item | Verdict | How on Plane | Source |
| --- | --- | --- | --- |
| Labels: Feature, Bug, Improvement, Refactor, Chore, Decision, `spec`, `signed-off`, `wayfinder:*` | Native | Project labels: names up to 255 characters and unique per project (so `wayfinder:map` is fine), with groups. Labels belong to one project, which is fine with one MyVGC project. Importing labels from a CSV is Pro, but the Linear importer brings labels over | [Work item labels][labels] |
| Projects | Native | No project limit on free. Linear projects come in as Modules through the importer | [Pricing][pricing], [Linear importer][linear-import] |
| Image uploads in issues and comments through an API (today `scripts/linear-put.ts`) | Workaround | Attachments: a three-step upload (create → signed upload to storage → confirm), 5 MB a file on free. Embedding an image inside `comment_html` isn't documented. Workarounds: attach the file to the work item and link it, or host the image elsewhere (the Factory's `pushFiles` orphan branch on GitHub) and put an `<img>` in the HTML. The MCP server's `upload_from_url` takes a public URL | [Attachments overview][attach], [Create attachment upload][attach-create], [MCP tools][mcp-tools] |
| An MCP server or CLI agents can use | Native | Official MCP server, MIT-licensed (`makeplane/plane-mcp-server`): hosted at `https://mcp.plane.so/http/mcp` (OAuth) or `…/http/api-key/mcp` (token, "for automations, CI, headless agents"), or local with `uvx plane-mcp-server stdio`. "The MIT-licensed server is free to use. The Plane features it can access follow your Plane plan." Its comment tool also takes HTML | [MCP server][mcp], [MCP tools][mcp-tools] |
| Pages and docs | Native (not needed) | Project Pages are free. The workspace Wiki is Pro, and nested pages, shared pages and page comments are Business. The map retires the ADR copies anyway | [Pricing][pricing], [Wiki][wiki] |
| Work item types and custom properties | Paid (Pro), not needed | "Work Items Types and Properties" and "Project-level custom properties" are on Pro. Labels cover our kinds | [Pricing][pricing] |
| Custom relation types | Paid (Enterprise Grid), not needed | Three default relations (Relates to, Duplicate, Implements) are enough. Implements needs timeline dependencies (Pro) | [Custom relations][custom-rel], [Relation definitions: plans][rel-defs] |
| Moving issues from Linear | Workaround | The Linear importer is free and brings over issues, states, labels, comments, attachments, description images and cycles. But "Relations → Parent: includes only parent-child relationships", and Linked Issues become Links. So blocked-by has to be re-created by a script. Moving only open issues means filtering before or after the import | [Linear importer][linear-import], [Pricing][pricing] |

### API

| Item | Verdict | How on Plane | Source |
| --- | --- | --- | --- |
| Auth for a bot identity like `myvgc-factory` | Workaround | Three kinds: a personal access token, which "authenticates as the user who created it" and isn't scope-limited; a workspace access token (Workspace Settings → Access Tokens, admins only); or a Plane OAuth app with a **bot token** (`client_credentials`, `pln_bot_…`, "for agents, webhooks, automation"). None of the three pages names a plan. A token for the maintainer's own account surely works on free. A separate bot account takes one of the 12 seats. Whether workspace tokens and bot tokens are on free has to be checked in a workspace | [v2 authentication][auth], [Choose token flow][token-flow], [MCP server: get a token][mcp], [Workspace settings][ws-settings] |
| Rate limits for a polling Run | Native | 60 requests a minute per key. `getSubIssues` on Plane costs about 1 + N + B calls (the children list, one dependencies read per child, one read per blocker), so a 20-ticket spec is about 40 calls, under one minute's budget. The Factory reads the frontier once a Run, not in a tight loop. It should honour `Retry-After` | [API v1 intro][v1intro], [v2 errors][errors] |

## What we'd pay for

Nothing on the checklist needs a paid plan if we build the GitHub workflow ourselves. Paying would buy convenience only:

| Feature | Plan | Price for one seat | What it replaces |
| --- | --- | --- | --- |
| GitHub integration (PR links, PR state mapping, Development panel) | Pro | $6/month billed yearly ($72/year), or $8 month to month | Our own Actions workflow for "Closes PROJ-N" and PR links |
| 100 MB attachments | Paid plans | as above | Keeping screenshots under 5 MB, or hosting them on GitHub |

Pro is billed per seat, so agents running on the maintainer's token add no cost. A separate bot member would be a second seat ($12–16/month).

## Open questions (need a live workspace)

1. Are workspace access tokens and OAuth bot tokens available on free?
2. Can sub-work items be dragged into an order in the parent's Sub-work items list, and does that order show anywhere in the API? The docs describe only grouping and ordering by property.
3. Does `comment_html` render an `<img>` with an outside URL, or an attachment's `asset_url`?
4. Is there a total storage cap on free?

## Sources

[pricing]: https://plane.so/pricing
[billing]: https://docs.plane.so/workspaces-and-users/billing-and-plans
[details]: https://docs.plane.so/work-items/work-item-details
[states]: https://docs.plane.so/core-concepts/issues/states
[labels]: https://docs.plane.so/core-concepts/issues/labels
[github]: https://docs.plane.so/integrations/github
[linear-import]: https://docs.plane.so/importers/linear
[wiki]: https://docs.plane.so/pages/wiki
[custom-rel]: https://docs.plane.so/work-items/custom-relations
[ws-settings]: https://docs.plane.so/workspaces/workspace-settings
[v1intro]: https://developers.plane.so/api-reference/introduction
[v2intro]: https://developers.plane.so/api-reference/v2/introduction
[auth]: https://developers.plane.so/api-reference/v2/authentication
[errors]: https://developers.plane.so/api-reference/v2/errors
[wi]: https://developers.plane.so/api-reference/v2/work-items/overview
[wi-list]: https://developers.plane.so/api-reference/v2/work-items/list-work-items
[wi-ident]: https://developers.plane.so/api-reference/v2/work-items/get-work-item-by-identifier
[wi-create]: https://developers.plane.so/api-reference/v2/work-items/create-work-item
[states-api]: https://developers.plane.so/api-reference/v2/states/overview
[labels-api]: https://developers.plane.so/api-reference/v2/labels/overview
[comments]: https://developers.plane.so/api-reference/v2/work-item-comments/overview
[relations]: https://developers.plane.so/api-reference/v2/work-item-relations/overview
[deps]: https://developers.plane.so/api-reference/v2/work-item-dependencies/overview
[rel-defs]: https://developers.plane.so/api-reference/v2/work-item-relation-definitions/overview
[attach]: https://developers.plane.so/api-reference/v2/work-item-attachments/overview
[attach-create]: https://developers.plane.so/api-reference/v2/work-item-attachments/create-attachment-upload
[mcp]: https://developers.plane.so/dev-tools/mcp-server
[mcp-tools]: https://developers.plane.so/dev-tools/mcp-server-tools
[token-flow]: https://developers.plane.so/dev-tools/build-plane-app/choose-token-flow

- Plane: [pricing][pricing], [billing and plans][billing].
- Product docs: [work item details][details], [states][states], [labels][labels], [GitHub integration][github], [Linear importer][linear-import], [Wiki][wiki], [custom relations][custom-rel], [workspace settings][ws-settings].
- API reference (v2 unless noted): [v1 introduction][v1intro], [v2 introduction][v2intro], [authentication][auth], [errors and rate limiting][errors], [work items][wi], [list work items][wi-list], [get by identifier][wi-ident], [create a work item][wi-create], [states][states-api], [labels][labels-api], [comments][comments], [relations][relations], [dependencies][deps], [relation definitions][rel-defs], [attachments][attach], [create attachment upload][attach-create].
- Developer tools: [MCP server][mcp], [MCP tools][mcp-tools], [choose token flow][token-flow].
