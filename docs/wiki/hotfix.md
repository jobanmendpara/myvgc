# Hotfix

Added 2026-12-31 (MYVGC-905). A Hotfix fixes Production while `main` isn't ready to ship (`CONTEXT.md`, ADR 50). It is built from the Release Production runs, never from `main`. As of this date none has been made, so these steps come from reading ADR 50 and the workflows, not from a run.

An agent prepares the branch and the PR. Only the maintainer pushes the Hotfix tag, starts the Promotion, or decides to skip UAT in an emergency.

## Branch

Find the version Production runs: Settings on [Production](https://myvgc.app), or, from a cloud thread that can't reach it, the newest successful Production record under the repository's [deployments](https://github.com/jobanmendpara/myvgc/deployments).

Branch off that tag:

```sh
git fetch origin --tags
git switch -c myvgc-<n>-hotfix-<slug> v0.4.7
```

If Production already runs a Hotfix, branch off its tag (`v0.4.7-hotfix.1`), and the next one is `v0.4.7-hotfix.2`. If the fix is already on `main`, `git cherry-pick -x` it.

**Don't add a migration.** Drizzle applies only migrations newer than the last one the database has. A Hotfix's migration would be newer than any on `main` that Production hasn't run yet, so a later Promotion would skip those without an error. A fix that needs a schema change is the maintainer's call first.

## PR

Open it into `main`, with "Closes MYVGC-N" in the body, so the required checks and the risky-path gate apply. Then:

- **Don't queue the merge.** It merges after the Promotion.
- **Don't rebase onto `main` or merge `main` into the branch** before the tag: that puts unshipped work in the Hotfix.
- **Test the branch itself** with `pnpm typecheck`, `pnpm lint` and `pnpm test`. The PR's checks run on the branch merged into `main`, not on the commit that gets tagged.

`scripts/wait-for-checks.sh <n>` exits 0 once `check` and `smoke / smoke` pass, without merging. If the PR conflicts with `main`, GitHub runs no checks on it: stop and tell the maintainer.

## Tag

Once the checks pass, the maintainer tags the branch tip:

```sh
git fetch origin
git tag v0.4.7-hotfix.1 origin/myvgc-<n>-hotfix-<slug>
git push origin v0.4.7-hotfix.1
```

"Release" publishes only `:0.4.7-hotfix.1`, leaving `:latest` and `:edge` alone. A tag never moves, so a further fix gets the next number.

## UAT

"Deploy UAT" follows by itself: it puts the Hotfix on UAT and smoke tests it. UAT's database keeps the migrations of the newer Releases it has run.

A merge into `main` before the Promotion puts the newer Release back on UAT. To bring the Hotfix back, run "Deploy UAT" with the version `0.4.7-hotfix.1`.

## Promote

The maintainer runs the Hotfix list in the [UAT sign-off checklist](uat-checklist.md#hotfix), then "Promote UAT version to PROD" with `0.4.7-hotfix.1`.

## Merge back and return UAT

After the Promotion, and before any later Release is promoted, merge the PR (`gh pr merge <n> --auto --merge --delete-branch`). If it now conflicts, merge `origin/main` into the branch first. The merge makes a new Release holding the fix, and "Deploy UAT" returns UAT to it. Check that the task is Done.
