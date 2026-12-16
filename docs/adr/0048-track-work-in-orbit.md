# 48. Track work in Orbit

Date: 2026-12-16
Status: Accepted. Supersedes ADRs 33, 45 and 46, and amends ADR 47.

## Context
Work is tracked in GitHub Issues (ADR 33), with each issue's status on a separate Project board (ADR 45) and its kind split between GitHub's Types and labels (ADR 46). An issue therefore has two status fields that nothing syncs, and moving a card takes four `gh project` calls.

The maintainer now runs Orbit, a self-hosted, open-source workspace with tasks, sub-issues, relations, labels and a status per task. Agents reach it through an MCP server, and scripts through a REST API. As of v0.6.0 its import keeps an issue's number and dates.

Orbit has its own GitHub sync. It copies labelled issues and PRs into Orbit one way, with the title and description read-only there, and it doesn't look for task identifiers in a PR.

## Decision
**Work is tracked in the `MYVGC` project of the maintainer's Orbit**, and nowhere else. An issue is an Orbit task, named by its identifier, such as MYVGC-12.

- **Status is the task's own**: Backlog, To Do, In progress, In review, Done, Not planned or Duplicate.
- **Labels carry the kind**, one per task: Feature, Bug, Improvement, Refactor, Chore or Decision. The Agent labels and `wayfinder:*` stay as they were. ADR 47 still holds, with a spec being a task labelled Feature.
- **A PR moves its task.** A line starting "Closes MYVGC-N" in the PR's body moves the task to In review when the PR opens, to Done when it merges, and back to In progress when it closes unmerged. `.github/workflows/orbit-task.yml` does it, since Orbit doesn't. It isn't a required check.
- **Orbit's automatic closing of parents and sub-issues is off**, because work closes only the issue it finishes.
- **Branches** are `myvgc-<n>-<slug>`, and PR titles end in `(MYVGC-N)`. The prefix is always written, because GitHub numbers its PRs separately and the two overlap.
- **The failure and picture-gaps reporters file tasks in Orbit**, with a service account's token.
- **GitHub Issues stays open as a public inbox.** The repo is public and Orbit isn't. Triage copies an accepted report into Orbit, and the report closes when the fix merges.
- **Only open issues moved**, each keeping its number: #867 is MYVGC-867. Closed issues stay on GitHub as history.
- **Orbit's address isn't written in the repo**, its logs or its run summaries. Workflows read it from a secret.

## Options rejected
- **Orbit as the board only, over its GitHub sync.** Work would stay split between two places, and an issue's status would be visible only in the one that can't edit it.
- **Turning GitHub Issues off.** Outsiders would have nowhere to report a bug, and links to old issues would stop opening.
- **Keeping the CI reports on GitHub Issues.** They wouldn't depend on Orbit being up, but the maintainer would have two places to check.
- **Moving the closed issues too.** They are readable where they are, as ADR 33 chose for Linear's.

## Consequences
- The tracker is now something the maintainer hosts, upgrades and backs up. It needs Orbit v0.6.0 or later.
- While Orbit is down, agents can't read or file work, the reporters go red without filing anything, and a merged PR leaves its task In review until someone moves it. PRs still merge and release.
- The plan is no longer public. Outsiders see PRs, ADRs and the inbox.
- GitHub no longer links a PR to its issue. The workflow comments the PR's address on the task instead.
- Agents need the Orbit MCP server connected, and `ORBIT_URL` and `ORBIT_TOKEN` in the shell to attach screenshots.
- Going back means reverting the cutover PR and reopening the moved issues on GitHub.
