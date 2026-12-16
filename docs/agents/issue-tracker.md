# Issue tracker: Orbit

Issues and specs for this repo are tasks in the `MYVGC` project of the maintainer's Orbit (ADR 48). Where a skill says issue or ticket, read task. Use the Orbit MCP tools (`mcp__orbit__*`) for every operation. If they are missing, say so and stop: don't file the work on GitHub instead.

Orbit isn't public and this repo is. Name a task by its identifier (MYVGC-12) in commits, PRs and docs, never by its URL, and never write Orbit's address.

Always write the prefix. `#12` is a GitHub PR or an old issue, not MYVGC-12.

## Labels

- Kind, one per task: `Feature`, `Bug`, `Improvement`, `Refactor`, `Chore`, `Decision`.
- Agent role, one at a time: see `triage-labels.md`.
- `approved` is a label on GitHub PRs, not in Orbit: the maintainer's approval of a PR that changes a risky path (`risky-change-gate`).

## Statuses

Backlog, To Do, In progress, In review, Done, Not planned and Duplicate. A task is open in the first four.

- **In progress**: set it when you claim the task.
- **In review** and **Done**: `orbit-task.yml` sets them when the PR opens and merges. Don't set them by hand, except when that run failed.
- **Not planned**: set it after a comment saying why.
- **Duplicate**: set `duplicate_of_id`, which moves the task there.

## Conventions

Look ids up by name each time (`list_projects`, `list_task_statuses`, `list_labels`, `list_members`) rather than pasting them in: an update takes ids, and a stale one points at the wrong thing.

- **Create a task**: `create_task` with `project_id`, `status_id` (To Do unless told otherwise), `title`, `description` (Markdown) and `label_ids`.
- **Read a task**: `get_task` (it takes MYVGC-12), `list_comments` and `list_task_relations`.
- **List tasks**: `list_tasks`, with `query` to search titles and descriptions. It returns closed tasks too and pages at 100, so follow `next_cursor`, then filter by `status_id` and `label_ids`.
- **Update a task**: `update_task` with the `version` you just read as `expected_version`. On "version changed", read it again and retry.
- **Labels and assignees**: `label_ids` and `assignee_ids` replace the whole list, so send the ones to keep too.
- **Make a task a sub-issue**: `parent_task_id`, on `create_task` or `update_task`.
- **Blocking**: `create_task_relation` with type `blocked_by`. A task is unblocked when every task that blocks it is Done, Not planned or Duplicate; in `list_task_relations`, a blocker is a `blocks` relation whose direction isn't `outgoing`.
- **Related tasks**: `create_task_relation` with type `related`.
- **Comment**: `create_comment`.
- **Screenshots**: `scripts/orbit-attach.sh MYVGC-12 <file>...`. It needs `ORBIT_URL` and `ORBIT_TOKEN` in the environment; if they aren't set, say so and give the files' paths. Pull requests do not embed screenshots, and no branch hosts images.
- **Close**: a merged PR closes its task. To close one with no PR, post the explanation with `create_comment`, then set Done or Not planned.
- **Closing words**: the PR body names each task it finishes on a line of its own that starts "Closes MYVGC-12"; `orbit-task.yml` reads nothing else. For a task the PR doesn't finish, write "Related to" or "Part of".

## GitHub Issues: the public inbox

Outsiders report bugs on GitHub Issues. Nothing is planned or worked on from there, and our own work is never filed there.

- **Accept a report**: create the task in Orbit with a link to the GitHub issue, then comment on the GitHub issue that it was accepted, naming the task's identifier. Leave it open. The PR that finishes the task has both "Closes MYVGC-12" and "Closes #34", so the reporter hears when it merges.
- **Need more from the reporter**: ask on the GitHub issue, in public words.
- **Decline**: comment why, then `gh issue close <n> --reason "not planned"`.
- GitHub closes an issue for close, fix or resolve in any form before `#N`, even after "doesn't". Write "Related to #N" for a report the PR doesn't finish.
- A closed issue may say it moved: #867 is MYVGC-867, the same number, for issues open on the day of the move.

## When a skill says "publish to the issue tracker"

Create an Orbit task.

## When a skill says "fetch the relevant ticket"

Read it as in **Read a task** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is one task with **child** tasks as tickets.

- **Map**: a task labelled `wayfinder:map`, holding the Notes, Decisions-so-far and Fog.
- **Child ticket**: a sub-issue of the map, labelled `wayfinder:<type>` (`research`, `prototype`, `grilling` or `task`). A claimed ticket is assigned to the driving dev.
- **Frontier query**: `list_tasks` with the map as `parent_task_id`, keeping open ones with no open blocker and no assignee; the lowest number wins.
- **Claim**: `update_task` adding your `get_me` user id to `assignee_ids`, the session's first write. When `get_me` has no user, use the maintainer's from `list_members`.
- **Resolve**: `create_comment` with the answer, then set Done, then add a gist and the identifier to the map's Decisions-so-far.
