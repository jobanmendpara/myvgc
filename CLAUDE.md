# Working rules

- **Check your work** with `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test`, as CI does. `pnpm --filter <package> exec vitest run <file>` runs one test file; the API's whole suite takes minutes.

## Shipping

- **Issues live in Linear** (team DEV, project MyVGC; labels Feature, Bug, Improvement, Refactor, Chore, Decision). A decision still to be made is a Decision issue. An ADR you add or change in `docs/adr/` is mirrored there as a document titled "ADR N: <title>", starting with a line naming the repo file.
- **Branch off `origin/main`** with the issue's identifier in the branch name, and say in the PR body which issue it closes (CI's `pr-text` job checks the wording).
- **Queue the merge** after `gh pr create` with `gh pr merge <n> --auto --merge --delete-branch`, then run `scripts/wait-for-checks.sh <n>` in the foreground until it exits 0, 1 or 5; its header says what each exit code wants.
