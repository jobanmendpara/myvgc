---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

## Branch

Work on a branch off `origin/main` (run `git fetch` first), named with the issue's identifier, such as the tracker's suggested branch name. If you are already on a branch for this issue, stay on it. Never commit to `main`. In a fresh worktree, run `pnpm install --frozen-lockfile` first.

## Build

Call the Skill tool with "tdd" where possible, at pre-agreed seams.

Use the repo's glossary (`CONTEXT.md`) for names in code, tests and UI text, and follow the ADRs in the area. If the plan turns out to be wrong or incomplete, or conflicts with a rule or an ADR, stop and ask. Don't improvise around it.

## Check

Run `pnpm typecheck` regularly and single test files regularly. To run more than one file, run `scripts/run-tests.sh --changed <n>-test.log` (the log in your scratchpad), which runs only the packages your change affects and their dependents; call it again with the same log each time it exits 2 (still running). A change to the root `package.json`, the lockfile or a tsconfig needs the full suite instead.

Output can be long. Write the full output to the log first, then filter the log with `tail -40` or `grep`: never pipe a test run straight into a filter, because the failure messages are lost, and the cause with them. Re-run only the failing test for detail.

Once done, run `pnpm typecheck`, `pnpm lint` and `pnpm format:check`, then the full suite once with `scripts/run-tests.sh <n>-test.log` (no `--changed`), in repeated foreground calls until it exits 0 or 1. A plain `pnpm test` can outlast the 180-second foreground limit, which moves it to the background and loses your hold on it. Report real results, failures included. A local pass doesn't replace CI, which runs the checks on every PR. If the work changes the image reader's instructions, `seenTeamSchema`, the default model or the web app's image shrinking, also run `pnpm accuracy` before and after, as CLAUDE.md says.

## Review and commit

Call the Skill tool with "code-review" to review the work. Fix what it finds with "fix-review" when the maintainer admits findings.

Commit your work to the branch.
