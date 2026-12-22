---
name: cleanup
description: Remove the worktrees and local branches left behind by finished work, then bring main up to date. Use after a PR merges, or when the user asks to tidy branches or worktrees.
disable-model-invocation: true
---

Tidy what finished work leaves behind. Cleanup is the maintainer-run housekeeping that updates the main checkout, the one exception to CLAUDE.md's rule to leave it as you found it. It deletes worktrees and branches, so it lists them and waits for approval first, unless the user asked for the cleanup in words or it is part of a ship they asked for.

## Find

1. `git fetch --prune origin`.
2. `git worktree list`, and `git branch --list`. A work item's worktree and branch are named after its task (such as `myvgc-491-short-title`; older ones start with the bare number).
3. For each candidate, check it is finished: its PR is merged (`gh pr list --head <branch> --state merged --json number`) or the user named it. Skip any branch with an open PR. Skip the current branch and `main`.
4. Look for leftovers from `pnpm preview`: run `pnpm preview:stop` for a worktree about to be removed.

List what will be removed, with any uncommitted files a worktree holds, and ask: **"Remove these worktrees and branches?"** Uncommitted work in a worktree cannot be recovered.

## Remove

For each approved item, from the main checkout:

- `git worktree remove <path>` (add `--force` only when the user approved losing its uncommitted files), then `git worktree prune`.
- `git branch -d <branch>`. PRs land as merge commits, but `-d` still fails while the local `main` is behind, so when the merged-PR check above found its PR, use `git branch -D <branch>`. When `-d` fails and no merged PR exists, warn and keep the branch.
- Never delete a remote branch of an open or unmerged PR. Report a remaining `origin/<branch>` with its PR state instead.

## Resync main

In the main checkout only, when it is on `main` and `git status --porcelain` is empty: `git pull --ff-only origin main`. Never merge, rebase, reset, stash or force. If it is on another branch, is dirty, or the pull isn't a fast-forward, skip it and say why.

## Report

What was removed, what was kept and why, and whether `main` was fast-forwarded, already up to date, or skipped.
