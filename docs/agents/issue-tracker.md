# Issue tracker: GitHub Issues

Issues and specs for this repo live as GitHub Issues on `jobanmendpara/myvgc` (ADR 33). Use the `gh` CLI for every operation. Run `gh` from inside a clone and it finds the repo itself.

## Labels

- Type, one per issue (ADR 46): `Feature`, `Bug` or `Task`. Bugs and Features carry no kind label.
- Kind label, for a Task only, one per issue: `Improvement`, `Refactor`, `Chore`, `Decision`.
- Spec state: `spec` for a spec, `signed-off` once the maintainer has signed it off.
- Agent role, one at a time: see `triage-labels.md`.
- `approved`: the maintainer's approval of a PR that changes a risky path (`risky-change-gate`).

## Statuses

There are two status fields, and nothing syncs them (ADR 45):

- **The MyVGC Project's Status** (Backlog, To Do, In progress, In review, Done, Not planned) is the source of truth. Read and set it on the board, or with `gh project item-edit`.
- **The issue's own status** (the badge by the title) is set by GitHub: In review when a PR opens, Done when "Closes #N" merges. Don't rely on it for an open issue; it may read Backlog while the board says To Do. The maintainer may set it to match.

Close an issue as not planned with `gh issue close <n> --reason "not planned"`.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body-file <file> --type Task --label Chore,ready-for-agent`; a Bug is `--type Bug` and a Feature `--type Feature`, with no kind label.
- **Read an issue**: `gh issue view <n> --comments`, or `gh issue view <n> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --label <label>`; add `--search '<words> in:title'` to look for one by title.
- **Make an issue a sub-issue**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>`.
- **Blocking**: GitHub's native dependencies. `gh issue create --blocked-by <n>,<n> ...` or `gh issue edit <child> --add-blocked-by <blocker>`. A ticket is unblocked when every blocker is closed. Count the open blockers with `gh issue view <n> --json blockedBy --jq '[.blockedBy.nodes[] | select(.state == "OPEN")] | length'`.
- **Related issues**: GitHub's "Relates to" link.
- **Comment**: `gh issue comment <n> --body "..."`.
- **Screenshots**: `gh issue comment <n> --attach <file>...` uploads each image into the comment (up to 50 files; `--attach 'shot.png#alt text'` sets the alt text). Pull requests do not embed screenshots, and no branch hosts images.
- **Labels**: `gh issue edit <n> --add-label "..."` and `--remove-label "..."`.
- **Close**: post the explanation with `gh issue comment`, then `gh issue close <n>`.
- **Closing words**: "Closes #N" in a PR body closes the issue on merge. Before an issue the PR doesn't finish, write "Related to" or "Part of", never close, fix or resolve in any form, before `#N`, `owner/repo#N` or an issue URL.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is one issue with **child** issues as tickets.

- **Map**: an issue labelled `wayfinder:map`, holding the Notes, Decisions-so-far and Fog.
- **Child ticket**: a sub-issue of the map, labelled `wayfinder:<type>` (`research`, `prototype`, `grilling` or `task`). A claimed ticket is assigned to the driving dev.
- **Frontier query**: the map's open sub-issues with no open blocker and no assignee; the first in the map's order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then add a gist and a link to the map's Decisions-so-far.
