# What we use in Linear today, and how to leave it

Checked 2026-11-28 for the map "Move off Linear before 2026-12-23" (GitHub #504; this is ticket #507). Linear was read only through the Linear MCP (read-only calls: nothing was created, edited or deleted). Linear's own docs, pricing page and changelog were read the same day.

## Summary

- **We use little of Linear.** One team (DEV), one live project (MyVGC), 7 statuses, 19 labels (one single-choice group, Agent), sub-issues, blocked-by and related relations, comments, branch names and 33 documents (all ADR copies). No cycles, estimates, custom views or templates. Milestones only on closed work. Priority is almost never set.
- **61 open issues would move**: 58 Backlog, 3 In Progress, 0 Todo, 0 In Review. 15 of the Backlog issues are in the old Puffin project (2025, no labels), 5 are this map's own issues, and 38 are MyVGC.
- **Creating a GitHub issue uses up a Linear issue.** The GitHub Issues sync is on for this repo. GitHub #504 to #508, created on GitHub at 16:13–16:14 UTC, are DEV-308 to DEV-312 in Linear, created the same second, with the parent link copied. So every map ticket, and every issue made in GitHub from now on, counts against Linear's cap until the sync is turned off.
- **The workspace is already over the free cap**: 294 issues on the DEV team, none archived (232 Done, 1 Duplicate, 61 open). The free plan allows 250 non-archived issues.
- **After 2026-12-23** (cancellation takes effect at the end of the paid period), Linear's docs say nothing is deleted and that with over 250 issues "you will no longer be able to create new issues". Nothing says the workspace goes read-only, so viewing, editing, commenting and export should keep working, but the docs don't say so outright. Old `linear.app/mendpara/issue/DEV-N` links stay readable to a signed-in member, since nothing is deleted.
- **Archiving won't get us under the cap in time.** Archiving is automatic only, and issues in an unfinished project (MyVGC is In Progress) aren't archived until the project is completed.
- **Export**: the workspace CSV has issue fields but **no comments and no attachments**. Comments come only through "Copy as Markdown", PDF, or the GraphQL API. For a full archive, a small API script (issues, comments, relations, documents, attachment URLs) beats the CSV.
- **The repo work is mostly in four places**: `factory/src/linear.ts` (replace, about 310 lines), the `CLAUDE.md` Tracking section, `scripts/linear-put.ts` and its test (delete or replace), and `docs/wiki/preview.md`'s "Screenshots in PRs". The rest is wording.

## Linear usage (DEV team, workspace "Mendpara")

### Statuses

Backlog (backlog), Todo (unstarted), In Progress (started), In Review (started), Done (completed), Canceled (canceled), Duplicate (duplicate). There's no Triage status, and nothing is in triage.

The Factory uses Todo, In Progress, In Review and Done (`FactoryStatus` in `factory/src/ports.ts`). People use Backlog for everything not yet picked up.

### Labels

All team-scoped to DEV. One group:

- **Agent** (single choice): `ready-for-agent`, `needs-human`, `ready-for-human`, `needs-info`, `needs-triage`. The Factory reads and sets `ready-for-agent` and `needs-human` and depends on the group being single-choice (`Tracker.setAgentLabel`: "in place of any other from the group").

Plain labels:

- Issue kind: Feature, Bug, Improvement, Refactor, Chore, Decision (the six `CLAUDE.md` names).
- Specs: `spec`, `signed-off` (`signed-off` is maintainer-only by convention, DEV-260).
- Wayfinder: `wayfinder:map`, `wayfinder:research`, `wayfinder:grilling`, `wayfinder:prototype`, `wayfinder:task`. These exist on GitHub as well, and the sync copies them across.

No archived or retired labels.

### Projects and milestones

| Project | Status | Milestones | Open issues |
| --- | --- | --- | --- |
| MyVGC (P-DEV-3) | In Progress | v0.3.0 (100%), v0.3.1 (100%) | 41 |
| Puffin (P-DEV-1) | Planned | Auth, Creator Studio, Classroom, Performance, Searching, Payments (all 0%, empty) | 15 |
| GloveBox (P-DEV-2) | Backlog | none | 0 |
| (no project) | | | 5 (this map, synced from GitHub) |

Milestones were only used for v0.3.0 and v0.3.1, both complete. No open issue has a milestone.

### Not used

- **Cycles**: none (`list_cycles` returned nothing).
- **Estimates**: every issue's estimate is empty (checked on the 250 newest issues).
- **Custom views**: none.
- **Templates**: none.
- **Priority**: set on 10 old issues (DEV-94 to DEV-101, DEV-166, DEV-167, DEV-204). Nothing reads it.
- **Assignee**: the maintainer on most closed issues; nothing in the Factory reads it.

### Used, and what depends on it

- **Sub-issues in manual order**: a spec's tickets are its sub-issues, and the Factory takes them in Linear's manual order (`subIssueSortOrder`, `factory/src/frontier.ts`).
- **Relations**: blocked-by (the frontier) and related (`getRelatedIssues`, and `createIssue` relates the follow-up to its ticket).
- **Comments**: the Factory writes and reads them (park reasons, retro bundles).
- **Branch names**: the Factory uses Linear's `branchName` for each ticket (`factory/src/linear.ts`, checked by `checkBranchName` in `hostgit.ts`).
- **Documents**: 33, all in MyVGC, all "ADR N: …" copies. The map already decided they retire.
- **Attachments**: PR screenshots from interactive agents go to Linear issues via `scripts/linear-put.ts` (`docs/wiki/preview.md`).
- **Integrations**: GitHub (PR linking by branch name or title, closing magic words, and GitHub Issues sync for this repo). The Linear MCP (agents' skills and wayfinder).

### Open issues by status

| Status | Count | Of which |
| --- | --- | --- |
| Backlog | 58 | MyVGC 38, Puffin 15, no project 5 (DEV-308 to DEV-312, this map) |
| Todo | 0 | |
| In Progress | 3 | DEV-269 (Factory spec), DEV-289 (its ticket), DEV-247 (a wayfinder map) |
| In Review | 0 | |
| **Total open** | **61** | |

Closed: 232 Done, 1 Duplicate (DEV-73), 0 Canceled. None of the 294 is archived. DEV-1 to DEV-14 and a few others don't appear at all (likely deleted). GitHub has 46 open issues, so some open Linear issues (at least the 15 Puffin ones) have no GitHub copy.

The open MyVGC Backlog: Feature DEV-40, 112, 296–306 (the Pokédex and Display-options batch); Improvement DEV-105, 111, 115, 141, 150, 152, 156, 157, 211, 237, 257, 295; Chore DEV-108, 128, 144, 146, 155, 239, and DEV-275 and DEV-307 (Factory sub-issues, `ready-for-human`); Refactor DEV-154; Decision DEV-41, 104, 107, 143.

## Repo touchpoints

Found with `grep -rniI linear` across the repo (excluding `node_modules` and `docs/adr`), then read. Sizes are rough.

| File | What depends on Linear | Change | Size |
| --- | --- | --- | --- |
| `factory/src/linear.ts` (310 lines) | The whole `Tracker` implementation: GraphQL queries for issues, sub-issues with sort order, team states, the Agent label group, comments, relations, creating and relating the follow-up issue, branch names. | Replace with the winner's version; delete at switchover (map decision). | Large: the main build. No tests of its own. |
| `factory/src/ports.ts` | `Tracker` interface; doc comments say "Linear". | Interface may keep its shape; reword comments. Whether `branch` comes from the tracker is the open question (GitHub has no suggested branch name). | Small to medium |
| `factory/src/factory.ts` | `tracker: (linearApiKey) => Tracker`, `LINEAR_API_KEY` in the `config.env` check, messages "wasn't found in Linear", "in Linear's order". | Swap the credential (GitHub: the App token already there; Plane: an API key), reword messages. | Small |
| `factory/src/cli.ts` | Imports `linearTracker`. | One import. | Trivial |
| `factory/src/run.ts`, `retro.ts`, `frontier.ts`, `prompts.ts`, `hostgit.ts` | Comments and messages naming Linear; `run.ts` line 932 strips closing magic words because Linear reads them. | Reword; revisit the magic-word guard (GitHub's closing keywords are close/fix/resolve, a subset of Linear's). | Small |
| `factory/test/harness.ts` and 9 test files (about 60 mentions) | Fake tracker, `LINEAR_API_KEY: 'lin_api_x'`, `linear.app/mendpara/issue/…` URLs, wording in test names and expected messages. | Rename and update expected strings and URL shape. Behaviour tests stay. | Medium (mechanical) |
| `scripts/linear-put.ts`, `scripts/linear-put.test.ts` | Uploads PR screenshots to Linear's signed links. | Delete, or replace with the winner's upload. Remove from `pnpm test:scripts`. | Small to medium, depending on the replacement |
| `CLAUDE.md` | Tracking section (issues live in Linear, labels, branch names, the closing-keyword rule for PR bodies, ADR mirroring); `pnpm factory` line (`LINEAR_API_KEY`, `--only DEV-M`, "Linear comment"). | Rewrite the Tracking section; drop ADR mirroring; update the Factory line. | Medium (careful wording) |
| `.claude/skills/retro/SKILL.md` | "Turn each accepted change into a Linear issue". | One line. | Trivial |
| `.claude/skills/to-spec/SKILL.md` | An example AC "writes nothing to Linear or GitHub". | One line. | Trivial |
| `.claude/skills/to-tickets/SKILL.md` | Mentions Linear as an example tracker. | Optional. | Trivial |
| `.claude/skills/wayfinder/SKILL.md`, `setup-matt-pocock-skills` | Expect `docs/agents/issue-tracker.md`, which doesn't exist. | Write that file for the winner (GitHub template exists in `setup-matt-pocock-skills/issue-tracker-github.md`). | Small |
| `.claude/skills/pr/SKILL.md` | Screenshot guidance that leads to Linear attachments. | Follows the screenshot decision. | Small |
| `docs/wiki/preview.md` | "Screenshots in PRs": Linear MCP `prepare_attachment_upload` plus `linear-put.ts`. | Rewrite the section. | Small |
| `docs/wiki/factory.md`, `shipping-flow.md` | Factory vocabulary and the closing-keyword history name Linear. | Add a dated entry; old history stays. | Small |
| Other `docs/wiki/*.md`, `docs/research/*.md`, `docs/adr/` | `DEV-N` and `linear.app` links as history. | None (map decision: old references stay). | None |

Nothing in `apps/`, `packages/`, `.github/workflows/` or `.sandcastle/` mentions Linear (`e2e/scripts/make-reading-fixtures.ts` only matches `createLinearGradient`).

## Leaving Linear

### What the export gives

From [Exporting data](https://linear.app/docs/exporting-data):

- **Workspace CSV** (Settings > Administration > Import Export, admins): issue fields such as ID, title, description, status, assignee, labels, cycle, parent issue and SLA status. The link is emailed and expires after 12 hours.
- **View CSV**: the same fields; members up to 250 issues at a time, admins up to 2,000. "Attachment files are excluded".
- **Project and initiative CSVs**.
- **Copy as Markdown**: title, description and comments, for one or several issues; also documents.
- **PDF**: one issue at a time.
- **API and webhooks**: everything else.

There is no JSON export. CSV has no comments, no attachments and no relations beyond the parent. For an archive that keeps comments and blocked-by links, a short script against the GraphQL API (the Factory already talks to it with `LINEAR_API_KEY`) is the way. Attachment files live on Linear's upload host behind signed URLs, so they need downloading while the workspace exists. The Linear docs don't say whether the API is limited on the free plan.

The existing GitHub copies already hold title, description, labels, comments and status for issues synced since the sync was turned on (the sync carries "title, description, status, assignee, labels, sub-issues, comments, and priority", per [GitHub integration](https://linear.app/docs/github)).

### What happens on 2026-12-23

From [Billing and plans](https://linear.app/docs/billing-and-plans), "Change or Cancel a subscription":

- "Subscription updates take effect at the end of the subscription period."
- "Nothing will be deleted."
- "If you have over 250 issues, you will no longer be able to create new issues."
- "Members will become Admins of the workspace, as all users are Admins on free plans."

The docs describe cancellation, not a paid month simply running out; I assumed they behave the same. They don't say the workspace goes read-only, and they don't say editing, commenting or export stop, so the only documented loss is creating issues. That also means the Linear version of the Factory's `createIssue` (the follow-up Improvement) and retro filing would fail after the date, and so would any GitHub issue the sync tries to copy in. What the sync does when it can't create the copy isn't documented.

Old links: nothing is deleted and the team is private to the workspace, so `linear.app/mendpara/issue/DEV-N` links keep working for anyone signed in to the workspace, and never worked for anyone else. Commits, PRs and wiki pages that cite them stay readable to the maintainer.

### What the free cap counts

- [Pricing](https://linear.app/pricing): Free is "250 issues", 2 teams, unlimited members, 10 MB uploads. Basic is $10 per user per month.
- [Linear for startups](https://linear.app/startups): the free plan has "250 issues (plus unlimited archived issues)". So the cap counts **non-archived** issues, open and closed alike.
- [Team issue limit](https://linear.app/docs/team-issue-limit), the separate 60,000 per-team limit, says the same thing for its own count: "issues continue to count toward the limit until they are archived". Deleted issues aren't covered; they sit in the archive's "Recently deleted" for 30 days ([Delete and archive issues](https://linear.app/docs/delete-archive-issues)).

We have 294 non-archived issues. Archiving doesn't help in time: "Archiving happens automatically with no option to manually archive items", the default period is six months ([changelog](https://linear.app/changelog/2020-08-19-auto-close-and-auto-archive)), and "Issues in active cycles or unfinished projects are archived only after those cycles or projects have also been completed" ([Delete and archive issues](https://linear.app/docs/delete-archive-issues)). Most closed issues are in MyVGC, which is In Progress. Deleting closed issues would get under 250 but loses them from Linear and the export, against the map's "closed issues stay as history".

### Does the GitHub sync turn new GitHub issues into Linear issues?

Yes. [GitHub integration](https://linear.app/docs/github), "GitHub Issues Sync": "One-way: issues created in GitHub will create a synced copy in Linear", or "Two-way: issues created in either the GitHub repo or Linear team will create a synced copy in the other software". "GitHub Issues Sync will only sync newly created issues."

Observed today:

| GitHub | Created (UTC) | Linear | Created (UTC) |
| --- | --- | --- | --- |
| #504 Map: move off Linear before 2026-12-23 | 16:13:38 | DEV-308 | 16:13:38 |
| #505 Can GitHub Issues and Projects do what we use Linear for? | 16:13:56 | DEV-309 | 16:13:56 |
| #506 Can Plane Cloud's free plan do what we use Linear for? | 16:13:58 | DEV-310 | 16:13:58 |
| #507 What we use in Linear today, and how to leave it | 16:13:59 | DEV-311 | 16:13:59 |
| #508 Pick GitHub or Plane | 16:14:00 | DEV-312 | 16:14:00 |

DEV-311 carries an attachment linking `github.com/jobanmendpara/myvgc/issues/507`, and DEV-309 to DEV-312 have DEV-308 as their parent, copied from GitHub's sub-issues. They land in team DEV with no project. So the map's tickets do use up Linear issues, and any GitHub issue created before the sync is turned off will too.

The docs don't say what happens to existing synced issues when the repo connection is removed. They give only the per-issue way out: "To manually stop syncing, remove the attachment from the Linear issue through its overflow menu." Turning the sync off is a Linear settings change (Settings > Integrations > GitHub, GitHub Issues section), which this research didn't make.

### Magic words, for the rewrite of the closing rule

From [GitHub integration](https://linear.app/docs/github): closing words are "close, closes, closed, closing, fix, fixes, fixed, fixing, resolve, resolves, resolved, resolving" and "complete, completes, completed, completing, implement, implements, implemented, implementing". Non-closing: "ref, refs, references, part of, contributes to, toward, towards". "relates to" and "related to" mark the PR as related. "skip" or "ignore" before an ID stops the link. Once Linear's GitHub integration is gone, only GitHub's own closing keywords matter (close, fix and resolve forms), which affects the `CLAUDE.md` rule and the guard in `factory/src/run.ts`.

## Open points

- Whether the sync, once over the cap, fails silently, errors on GitHub, or stops: not documented. Turning it off before 2026-12-23 avoids finding out.
- Whether the GraphQL API keeps working for export after the plan ends: not documented, though nothing says otherwise. Exporting before 2026-12-23 avoids the question.
- The Puffin project's 15 open issues aren't MyVGC's. Whether they move with the rest is for the maintainer.

## Sources

- Linear MCP, read on 2026-11-28: `list_issue_statuses`, `list_issue_labels` (team DEV, with groups and archived), `list_projects` (with milestones and archived), `list_cycles`, `list_custom_views`, `list_templates`, `list_documents`, `list_issues` by state type (backlog, unstarted, started, completed, canceled, triage, Duplicate; with archived), `get_issue DEV-311`.
- `gh issue view` 504 to 508 and `gh issue list --state open`.
- [Linear pricing](https://linear.app/pricing)
- [Linear for startups](https://linear.app/startups)
- [Billing and plans](https://linear.app/docs/billing-and-plans)
- [Exporting data](https://linear.app/docs/exporting-data)
- [GitHub integration](https://linear.app/docs/github)
- [GitHub Issues sync changelog, 2023-12-14](https://linear.app/changelog/2023-12-14-github-issues-sync)
- [Delete and archive issues](https://linear.app/docs/delete-archive-issues)
- [Team issue limit](https://linear.app/docs/team-issue-limit)
- [Auto-close and auto-archive changelog, 2020-08-19](https://linear.app/changelog/2020-08-19-auto-close-and-auto-archive)
