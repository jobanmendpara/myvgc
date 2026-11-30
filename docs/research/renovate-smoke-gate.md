# Renovate bump PRs: the smoke test as a required check, then auto-merge

Checked 2026-11-30 for MyVGC (DEV-366, part of the map DEV-363 "Balance patches reach MyVGC automatically").

Question: how can a data-bump PR from the Renovate GitHub App be required to pass the smoke test before GitHub's auto-merge (`platformAutomerge`) merges it, without slowing every other PR? Does `main`'s protection need changes, and how do the repo's branch rules treat the Renovate App?

Already settled on the map: the Renovate GitHub App, one grouped rule for `@pkmn/dex` and `@pkmn/mods` (pinned exactly in `packages/core/package.json`), checked daily, `platformAutomerge`.

## Summary

- **Nothing new is needed to make the smoke test required.** The question's premise is out of date. `ci.yml` already calls `smoke.yml` as the job `smoke` on every pull request into `main`, and `main`'s branch protection already requires `smoke / smoke`, alongside `check` and `risky-change-gate`. A Renovate PR gets all three, like any other PR.
- **So no workflow change, no path filter and no Renovate-only ruleset.** Every PR already pays for the smoke test (about 5 minutes on PR #586, in parallel with `check`'s 7). A path-gated smoke job would only speed up other PRs, which is a separate choice, not something Renovate needs.
- **No change to `main`'s protection either.** "Allow auto-merge" is on, no review is required, there is no CODEOWNERS file, and there are no rulesets. The Renovate App enables auto-merge on its PR, and GitHub merges once the three required checks pass. The App is not an admin, so it gets no bypass.
- **A bump PR passes the risky-path gate on its own.** It changes `packages/core/package.json` and `pnpm-lock.yaml`, and neither is a risky path. The config file must go at the repo root (`renovate.json`), not under `.github/`, or adding it would need `approved` (and any later edit to it too).
- **The work left is one config file** (sketch below), committed before installing the App, so the App skips its onboarding PR and never opens PRs for other packages.

## What the repo has today

Read from the repo at `jobanmendpara/myvgc@80e035f` and from the GitHub API on 2026-11-30 (read only).

- `.github/workflows/ci.yml`: on `pull_request` (no path filter), job `check`, and job `smoke` with `if: github.event_name == 'pull_request' && github.base_ref == 'main'` that `uses: ./.github/workflows/smoke.yml`. A reusable workflow's check is named `<caller job> / <called job>`, hence `smoke / smoke`. `release.yml` calls the same `smoke.yml` again before publishing.
- `.github/workflows/risky-change-gate.yml`: on `pull_request`, one job with no path filter. Its risky paths are `apps/api/drizzle/*`, `docs/adr/*`, `apps/api/src/team-reader.ts`, `packages/core/src/seen-team.ts`, `apps/api/src/config.ts`, `apps/web/app/lib/shrink-image.ts`, `apps/api/test/reading-fixtures/*`, `apps/api/test/reading.accuracy.ts`, `apps/api/scripts/accuracy.ts` and `.github/*`.
- `gh api repos/jobanmendpara/myvgc/rulesets`: `[]`. No rulesets.
- `gh api repos/jobanmendpara/myvgc/branches/main/protection`: required status checks `check`, `smoke / smoke` and `risky-change-gate`, each with `app_id: 15368` (GitHub Actions); `strict: false`; `enforce_admins: false`; no required reviews; no push restrictions.
- Repo settings: `allow_auto_merge: true`, `allow_merge_commit: true`, `delete_branch_on_merge: true`. Default workflow token is read only, and Actions can't approve PRs.
- `gh pr checks 586` (last merged PR): `check` pass 7m20s, `smoke / smoke` pass 5m12s, `risky-change-gate` pass 4s.
- `packages/core/package.json` pins `"@pkmn/dex": "0.10.13"` and `"@pkmn/mods": "0.10.13"`. No other `package.json` names an `@pkmn` package. The lockfile also holds `@pkmn/dex-types@0.10.13` and `@pkmn/types@5.0.0`, which come in through `@pkmn/dex`.
- Root `package.json`: `"packageManager": "pnpm@10.28.0"`, `engines.node: ^24.11.0`. `pnpm-workspace.yaml` sets `engineStrict: true` and no `minimumReleaseAge`.
- `docs/wiki/shipping-flow.md` records that branch protection with auto-merge was turned on 2026-11-15 and that the required checks are `check` and `smoke / smoke` (plus `risky-change-gate` since DEV-289).

## Required checks: why the current set-up already works

- GitHub: checks from a workflow skipped by path filtering, branch filtering or a commit message "stay in a "Pending" state and block merging". A job skipped by a conditional "reports "Success"". GitHub's advice: "Avoid requiring workflows that can be skipped." ([Troubleshooting required status checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks))
- `ci.yml` follows this: the workflow has no path filter, and `smoke` is gated by a job-level `if:` that is always true on PRs into `main`. So `smoke / smoke` always reports on a PR, Renovate's included.
- The required checks are tied to the GitHub Actions app (`app_id: 15368`). That is the app that runs these workflows on a Renovate PR, so there's no "not set by the expected GitHub App" mismatch (same page).
- The workflows do run for the Renovate App's pushes. GitHub only withholds new runs for events made with `GITHUB_TOKEN`; "a GitHub App installation access token" does trigger workflows ([Triggering a workflow](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)). Run approval applies to "a contributor's pull request from a fork" ([Approving workflow runs from forks](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/approve-runs-from-forks)). The Renovate App pushes its branches into the repo itself, under `branchPrefix`, default `renovate/` ([Renovate options source](https://github.com/renovatebot/renovate/blob/main/lib/config/options/index.ts)); fork mode needs a `forkToken`, which is a self-hosted, global-only setting (same file).

### If other PRs should skip the smoke test later

Not needed for Renovate, but the ticket asked. The safe shape, by the rule above, is to keep the `smoke` job always present and decide inside it, or with a job-level `if:` fed by an earlier job's output: a skipped job reports Success, so `smoke / smoke` still reports. A `paths:` filter on the workflow would leave it Pending and block every PR that doesn't match. Since `smoke` is a reusable-workflow call, the job-level `if:` route is the simpler one: a small `changes` job lists the PR's files (as `risky-change-gate` already does with `gh api .../pulls/<n>/files`) and outputs a flag; `smoke` adds `needs: changes` and `if: needs.changes.outputs.run == 'true'`. That trade-off (how much the smoke test catches on UI-only PRs) is a separate decision, and this ticket doesn't recommend it.

## Auto-merge: how `platformAutomerge` meets `main`'s protection

- Renovate: `platformAutomerge` defaults to `true`. With `automerge` on and `automergeType=pr`, it "speeds up merging via the platform's native automerge functionality" and "will configure PRs to be merged after all (if any) branch policies have been met". The docs warn that without "Require status checks before merging" GitHub "might merge Renovate PRs even if the repository's tests have not started". ([Renovate: platformAutomerge](https://docs.renovatebot.com/configuration-options/#platformautomerge)) MyVGC has required checks, so this is covered.
- GitHub: "Before you use auto-merge, it must be enabled for the repository" (it is). "People with write permissions to a repository can enable auto-merge for a pull request." "Auto-merge merges a pull request automatically after all required reviews and status checks pass." Auto-merge is disabled "if someone without write permissions pushes new changes to the head branch". ([Automatically merging a pull request](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request))
- The Renovate App needs Contents, Pull requests, Workflows, Checks and Commit statuses read and write ([Renovate: GitHub platform](https://docs.renovatebot.com/modules/platform/github/), self-hosted App table; the Mend-hosted App asks for its own set at install). With Contents write it counts as having write access, so it can enable auto-merge and its rebases don't cancel it. "On Bitbucket Server, GitHub and GitLab, Renovate re-enables the PR for platform-native automerge whenever it is rebased." (platformAutomerge docs above)
- Things that would block it, none of which MyVGC has: required reviews ("Renovate cannot automerge its own PR until such a review has happened"), CODEOWNERS, or a push allow-list without Renovate ([Renovate: Automerge](https://docs.renovatebot.com/key-concepts/automerge/), "Required Pull Request reviews", "Codeowners", "Committer restrictions").
- Merge method: `automergeStrategy` defaults to `auto` ("If possible, Renovate follows the merge strategy set on the platform"), and "On supported platforms, `automergeStrategy` also applies when using platform-native automerge." ([automergeStrategy](https://docs.renovatebot.com/configuration-options/#automergestrategy)) The repo allows all three methods, and its convention is merge commits, so set `"automergeStrategy": "merge-commit"` to be explicit.
- `strict: false` and rebasing: `rebaseWhen=auto` uses `behind-base-branch` when automerging, but "This behavior is no longer guaranteed when `platformAutomerge` is `true` because the platform might automerge a branch which is not up-to-date." ([rebaseWhen](https://docs.renovatebot.com/configuration-options/#rebasewhen), platformAutomerge) That is the same gap every MyVGC PR already has (`docs/wiki/shipping-flow.md`, "Known gap found on 2026-11-18": `main`'s push CI runs `check` but skips `smoke`). The bump PR's own run tests `@pkmn` on the PR's base; `main`'s `check` run after the merge is the backstop. No change proposed.
- `automergeSchedule` can't hold back a platform auto-merge: "When `platformAutomerge` is enabled, Renovate enqueues the platform PR automerge at time of creation, so the schedule specified in `automergeSchedule` cannot be followed." ([automergeSchedule](https://docs.renovatebot.com/configuration-options/#automergeschedule)) So only `schedule` matters.

## Renovate settings, one by one

- **`packageRules` + `groupName`**: one rule matching `@pkmn/dex` and `@pkmn/mods` with a `groupName`, so both move in one branch and one PR. They are released together at the same version (both `0.10.13` today).
- **Everything else off**: a first rule `{"matchPackageNames": ["*"], "enabled": false}`, then the `@pkmn` rule with `"enabled": true`. Later rules override earlier ones. No `extends: ["config:recommended"]`, which would turn on updates for every dependency.
- **`rangeStrategy`**: default `auto`. For npm, an out-of-range update "replaces the range", and an exact pin like `0.10.13` is replaced by the new exact version. `pin` is only needed to turn ranges into exact versions ([rangeStrategy](https://docs.renovatebot.com/configuration-options/#rangestrategy)). Setting `"rangeStrategy": "pin"` on the rule is harmless and states the intent; either works.
- **`schedule`**: the `schedule:daily` preset is `* 0-3 * * *` ("Schedule daily before 4 AM", [schedule presets source](https://github.com/renovatebot/renovate/blob/main/lib/config/presets/internal/schedule.preset.ts)). `schedule` only limits when Renovate creates branches; it "does not itself cause or trigger Renovate to run", and Renovate recommends "a time window of at least 3-4 hours" ([schedule](https://docs.renovatebot.com/configuration-options/#schedule)). Set `timezone` so the window is predictable (default is UTC). Default `schedule` is "at any time", which also works if speed matters more than quiet.
- **`minimumReleaseAge`**: default `null`. When set, Renovate adds a `renovate/stability-days` check, and with the default `internalChecksFilter: "strict"` "All pending releases will be filtered. PRs will be skipped unless a non-pending version is available". So no branch exists until the version is old enough, and the platform auto-merge can't race it ([minimumReleaseAge](https://docs.renovatebot.com/configuration-options/#minimumreleaseage), [internalChecksFilter](https://docs.renovatebot.com/configuration-options/#internalchecksfilter); defaults from the [options source](https://github.com/renovatebot/renovate/blob/main/lib/config/options/index.ts)). Renovate's npm example is `3 days`, because "npm packages less than 72 hours (3 days) old can be unpublished". It also says: "Do _not_ use `minimumReleaseAge` to slow down fast releasing project updates." For balance patches, a delay works against the map's goal. Recommendation: leave it unset, or at most `1 day` if the maintainer wants a buffer against a bad `@pkmn` release. Setting it only in `packageRules` passes nothing to pnpm, so pnpm 10.28 isn't affected ([Minimum Release Age](https://docs.renovatebot.com/key-concepts/minimum-release-age/), "pnpm").
- **`automerge: true`, `automergeType: "pr"`** (the default type), `platformAutomerge` left at its default `true`.
- **`ignoreTests`**: leave `false`. Renovate's own path to automerge waits for "every status check" to succeed ([ignoreTests](https://docs.renovatebot.com/configuration-options/#ignoretests)); GitHub's auto-merge waits for the required ones.
- **`dependencyDashboard`**: optional. With everything but `@pkmn` disabled it stays small, and it shows pending or failed bumps.

## Recommended design

1. Add `renovate.json` at the repo root through a normal PR. It is not a risky path, so it merges on green.
2. Then install the Renovate GitHub App on this repo only. With a config already in the repo, the App starts from it and opens no onboarding PR.
3. Leave `ci.yml`, `smoke.yml`, the risky-path gate and `main`'s branch protection as they are.
4. A bump PR then runs `check`, `smoke / smoke` and `risky-change-gate`. All three pass, and GitHub merges it with a merge commit. A failed check leaves the PR open; Renovate then adds assignees or reviewers if any are configured ([Automerge](https://docs.renovatebot.com/key-concepts/automerge/), "Assignees and Reviewers").

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "timezone": "America/Chicago",
  "schedule": ["* 0-3 * * *"],
  "dependencyDashboard": true,
  "packageRules": [
    {
      "description": "Only the Showdown data packages are updated.",
      "matchPackageNames": ["*"],
      "enabled": false
    },
    {
      "description": "Balance patches: bump @pkmn/dex and @pkmn/mods together and merge once CI and the smoke test pass.",
      "matchPackageNames": ["@pkmn/dex", "@pkmn/mods"],
      "enabled": true,
      "groupName": "Showdown data",
      "rangeStrategy": "pin",
      "automerge": true,
      "automergeType": "pr",
      "automergeStrategy": "merge-commit"
    }
  ]
}
```

The timezone is a placeholder for the maintainer's. `platformAutomerge` is left at its default `true`.

## Open points

- **What the smoke test proves for a data bump.** `smoke / smoke` checks that the image builds and the app runs end to end. Whether it, or `check`'s unit tests in `packages/core`, would catch a bump that breaks something (a renamed move, a missing Pokémon) is a separate question for the map.
- **Merging is not releasing.** A merged bump reaches the published image only when a `v*.*.*` tag runs `release.yml`. Whether bumps should cut a release is outside this ticket.
- **Renovate's pnpm and Node.** Renovate regenerates `pnpm-lock.yaml` itself, using `packageManager: pnpm@10.28.0`. With `engineStrict: true` and `engines.node: ^24.11.0`, the first bump PR should be watched for a `renovate/artifacts` error; if one appears, set Renovate's `constraints` (for example `{"node": "24"}`). Not verified here, because it needs the App installed.
- **Branch names carry no Linear identifier.** Renovate's branches (`renovate/showdown-data`) won't link to a Linear issue. That's fine for an automated bump, but `CLAUDE.md`'s "Link work to its issue" rule doesn't fit them; the map may want to say so.
