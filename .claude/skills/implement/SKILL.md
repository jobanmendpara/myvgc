---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

## Branch

Work on a branch off `origin/main` (run `git fetch` first), named with the issue's identifier, such as the tracker's suggested branch name. Create it in its own worktree, from the main checkout's root (the first path in `git worktree list`): `git worktree add --no-track .claude/worktrees/<branch> -b <branch> origin/main`, then work in that folder and push with `git push -u origin <branch>`. If you are already on a branch for this issue, stay on it. If the branch already exists, `-b` fails: work in its worktree when `git worktree list` shows one, or else add one without `-b` (`git worktree add .claude/worktrees/<branch> <branch>`). Never commit to `main`. In a fresh worktree, run `pnpm install --frozen-lockfile` first.

## Build

Call the Skill tool with "tdd" where possible, at pre-agreed seams.

Use the repo's glossary (`CONTEXT.md`) for names in code, tests and UI text, and follow the ADRs in the area. If the plan turns out to be wrong or incomplete, or conflicts with a rule or an ADR, stop and ask. Don't improvise around it.

## Check

Run `pnpm typecheck` regularly and single test files regularly. For more than one file, run `scripts/run-tests.sh --changed <scratchpad>/<n>-test.log`, which tests only what your change affects; its header says how to call it and read the log. Re-run only the failing test for detail.

Once done, run `pnpm typecheck`, `pnpm lint` and `pnpm format:check`, then the full suite once with `scripts/run-tests.sh <scratchpad>/<n>-test.log` (no `--changed`). Report real results, failures included. If the work changes the image reader's instructions, `seenTeamSchema`, the default model or the web app's image shrinking, also run `pnpm accuracy` before and after, as CLAUDE.md says.

## Review and commit

Call the Skill tool with "code-review" to review the work, and take the verdict from its report (its Aggregate section says when a review has run). When the maintainer admits findings, ask them to type `/fix-review`: the Skill tool refuses it, because it is marked for the maintainer to type.

Commit your work to the branch, then end your hand-back with one line:

```
Review: run, verdict <APPROVE|CHANGES_REQUESTED|BLOCKED> | not run, because <reason>
```
