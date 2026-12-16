# 33. Track work in GitHub Issues

Date: 2026-12-09
Status: Superseded by ADR 48 (was: Accepted (DEV-333)).

## Context
Work is tracked in Linear. The workspace holds 294 issues against the free plan's cap of 250. One paid month runs out on 2026-12-23, and paying long term is ruled out. From that date Linear can't create issues, which breaks filing new work and the sync's copies of new GitHub issues. Linear deletes nothing, so it stays readable.

We use little of Linear: no cycles, estimates, views or templates. The workflow needs issues, statuses, labels, sub-issues, blocked-by and related links, a link from a PR that closes its issue, and a place to show screenshots. The target cost is $0. Only the maintainer and agents use the tracker, so seat limits don't matter.

The GitHub Issues copies the sync has made since 2026-11-04 already exist for every issue.

## Decision
**Work is tracked in GitHub Issues on this repo.** All state lives on the issues, so the tracker needs nothing beyond GitHub:

- **Statuses** are GitHub's built-in issue statuses (Backlog, Todo, In progress, In review, Done, Not planned for Canceled). GitHub moves an issue to In review when its PR opens, and to Done when "Closes #N" merges. This feature is a public preview.
- **Labels** carry the rest: the kinds Feature, Bug, Improvement, Refactor, Chore and Decision, and the Agent labels `ready-for-agent`, `ready-for-human`, `needs-info` and `needs-triage`. GitHub's issue types are not used.
- **Links** use sub-issues, blocked-by and "Relates to".
- **Branches** are `<n>-<slug>`, and the PR body's "Closes #N" links and closes the issue.
- **Screenshots** go on the issue with `gh issue comment <n> --attach <file>...`, replacing `scripts/linear-put.ts`.
- **A Project board is optional**, for the maintainer only: a Project with "Sync with issue status" on, so dragging a card changes the real issue. Nothing depends on it.
- **ADRs stay only in `docs/adr/`.** The Linear copies are retired and the new tracker gets none; issues link to the repo file.
- **Only open issues move.** Their existing GitHub copies become the issues, after a move script checks them, sets statuses, Agent labels and links, and tidies the labels. Closed issues and old `DEV-N` references stay as history.

The move is built and merged without being used while Linear keeps working. It happens on one cutover day (2026-12-13, latest 2026-12-20) in one cutover PR that rewrites the workflow rules.

### Fallback: status labels
If GitHub's issue statuses change while still in preview, status moves to labels `status:todo`, `status:in-progress` and `status:in-review`, plus how the issue was closed (completed or not planned) for Done and Not planned. This is decided now and not built.

## Options rejected
- **Plane Cloud (free plan).** Every method we need works over its free REST API, but it limits requests (60 a minute) and has HTML-only bodies, and the GitHub integration (PR links, state on merge) is Pro only, at $6 to $8 a seat a month. Free would need our own Actions workflow. Its Linear importer drops blocked-by.
- **It's a Plan, self-hosted.** The free Community edition does what we need, but it costs hosting (a Mac with a tunnel and a domain, or about 7 euros a month on a VPS), and the project is months old with one main maintainer and occasional API breaks.
- **Self-hosted Plane.** The same features as Plane Cloud free, plus a server, backups and upgrades to run.
- **Huly.** It needs 8 to 16 GB of RAM and bundles chat, docs and video we don't need.
- **Paying for Linear.** Ruled out against the $0 target.
- **Moving the repo to a GitHub organisation.** It would change the image name, need the GitHub App installed again and re-wiring, all for a Project that the issue statuses make unnecessary.

## Consequences
- The tracker costs $0, and issues, PRs, branches and CI sit in one place.
- Built-in issue statuses are a preview and may change; the status-label fallback covers that.
- The Linear–GitHub sync goes off on cutover day. Until then every GitHub issue created also becomes a Linear issue, which is harmless while the month is paid.
- `CLAUDE.md`'s Tracking section, the `docs/agents/` tracker docs and the `pr`, `to-spec` and `to-tickets` skills describe GitHub from the cutover on. The ADR mirror in Linear ends, so rules that ask for one go.
- The old Puffin project and the Linear workspace are left as they are.
- Reverting the cutover PR before the sync goes off brings back the Linear rules. After, the PR is reverted, the sync turned back on, and the move retried by 2026-12-20.
