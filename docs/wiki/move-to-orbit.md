# Move to Orbit

The move from GitHub Issues and the MyVGC Project to the maintainer's Orbit, started 2026-12-16. The decision is ADR 48; this page records how the work went and does not copy it. The move before it is [Move to GitHub Issues](move-to-github-issues.md).

## The maintainer's decisions (2026-12-16)

- Orbit replaces both the issues and the board, rather than the board alone.
- GitHub Issues stays open as a public inbox.
- Only open issues move. On 2026-12-16 there were 74, and #677 (Renovate's dashboard) stays.
- The failure and picture-gaps reporters file in Orbit.

## What was found while planning (2026-12-16)

- The Orbit in use was older than v0.6.0: its API had no task relations, and its MCP tools couldn't set labels. Upgrading came first.
- Orbit refuses a query parameter it doesn't know, and its project list takes none, not even `limit`. The tests' stub Orbit (`scripts/orbit-stub.ts`) refuses them too.
- Orbit's project settings close parents and sub-issues automatically by default, against the rule to close only the finished issue.
- curl names the host when it can't connect. GitHub masks a secret only where the whole value appears, so a secret address wouldn't hide the bare host in a public log. `.github/scripts/orbit.sh` drops curl's messages for that reason.

## The import (2026-12-16)

- The maintainer upgraded Orbit to v0.6.0, turned off both automatic closing options, and made two tokens: a personal one with Import mode that expires after 7 days, and a service account's for CI.
- 73 issues and 10 comments moved with a one-off script that was not committed, each issue keeping its number (#867 is MYVGC-867). It read every task back and compared text, status, labels, comments, parents, blockers and dates with GitHub: all matched.
- #15 and #717 had no Status on the board. The maintainer put them at Backlog and To Do.
- The first import token lacked Import mode, which a token can't gain later. The check that ran before the import caught it.
- The cutover is MYVGC-868, the first task made in Orbit.

## The first checks (2026-12-18)

- Both reporters filed one task from `main` and added to it on a second run (MYVGC-869, MYVGC-870, then closed as Not planned). One picture-gaps run timed out reaching Orbit and passed on a rerun.
- `orbit-task.yml` never started: GitHub blocks `pull_request_target` in public repositories by default, which shows only as a startup failure and an annotation on the run's page. It now runs on `pull_request` and checks out the script from the base branch.

Related: [shipping flow](shipping-flow.md), [conventions](conventions.md).
