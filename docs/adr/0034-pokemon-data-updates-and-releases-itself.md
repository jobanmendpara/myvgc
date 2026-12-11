# 34. Pokémon data updates and releases itself

Date: 2026-11-30
Status: Accepted (DEV-377). Amends ADR 12 and ADR 15. Amended by ADR 41: a Data bump is a change to the Showdown pin, opened by a scheduled workflow through our own GitHub App, not by Renovate. Amended by ADR 42: an automated image bump also merges by itself, and a change to the committed Sprites or Item icons releases the next patch version. Amended by ADR 43: every merge into `main` releases the next patch version, not only a Data bump, a Balance-corrections change or an image bump.

## Context
Pokémon data comes from Showdown's Champions data through `@pkmn/dex` and `@pkmn/mods`, pinned to an exact version (ADR 12). Until now a Balance patch reached Users only when the maintainer noticed a new @pkmn version, bumped the pin by hand, tagged a release and redeployed. @pkmn publishes by hand whenever its maintainer next imports Showdown, anywhere from 10 hours to 49 days after a change (DEV-364). The map DEV-363 sets the goal: Users have the data within about a day of @pkmn publishing it, and the maintainer hears about it only when something needs a human.

The research in `docs/research/renovate-smoke-gate.md` (on the branch `research/renovate-smoke-gate`, DEV-366) found that `main` already requires `check`, `smoke / smoke` and `risky-change-gate` on every pull request, and that GitHub's auto-merge is on with no required reviews. A bump PR from a bot can therefore merge on those checks with no change to the workflows or to `main`'s protection.

## Decision
- **Renovate bumps the data.** The Renovate GitHub App, not Dependabot and not a home-made workflow, keeps `@pkmn/dex` and `@pkmn/mods` current. Its config is `renovate.json` at the repo root: every package is disabled except one grouped rule for the two @pkmn packages, so they always move together in one PR. The pins stay exact (`rangeStrategy: "pin"`), as ADR 12 requires. Renovate looks daily between 00:00 and 04:00 UTC, with no `minimumReleaseAge`, since a delay works against the freshness target. The config lives outside `.github/` so that it, and the PRs it produces, aren't risky paths.
- **A bump merges on the required checks.** The rule sets `automerge` with GitHub's own auto-merge (`platformAutomerge`) and a merge commit, matching the repo's convention. GitHub merges the PR once `check`, `smoke / smoke` and `risky-change-gate` pass. A bump changes only `packages/core/package.json` and `pnpm-lock.yaml`, so the risky-path gate passes it without `approved`. `packages/core`'s checks for data bumps (DEV-374) keep stale move descriptions and an unknown Champions mod from merging, which is why the Renovate App is installed only after they are on `main`.
- **Every data bump releases a patch version, and so does every Balance-corrections change.** When a data bump or a change to the Balance corrections (DEV-369) merges into `main`, a workflow tags the next patch version (`v0.3.0` → `v0.3.1`) and runs the release (ADR 15), which publishes the version tag and `:latest`. Other releases stay manual. This is built in DEV-378.
- **The hosted install redeploys.** Once the maintainer's hosted install runs on Coolify, the release asks Coolify to redeploy `:latest` and waits for the result (DEV-365). Until then, merging and releasing is where the automation ends.
- **A human is needed only when:**
  - a bump PR fails a check (stale text the rules can't fix, an unknown Champions mod, a breaking change in @pkmn's API). The PR stays open and GitHub's notification is the signal;
  - a new Regulation appears. Its dates are announced well ahead (ADR 16), and adding it stays a human PR; the automation only notices it, through the failing test for an unknown Champions mod;
  - a release or deploy fails. That also opens a Linear Bug, or comments on the open one with the same title (DEV-368). Amended 2026-12-10 (ADR 33): the Bug is now a GitHub issue, opened or commented on by `report-failure.yml`.
- **Scope.** "Automatic" covers the maintainer's hosted install only. Other self-hosters get each release as `:latest` and can choose an auto-updater; the README is to document one as optional. The maintainer's tailnet dev server keeps updating by hand.

## Consequences
- The @pkmn version on `main` changes without a person opening the PR. A bad @pkmn release that passes every check reaches `:latest` within about a day; the guard is the tests in `packages/core` and the smoke test, not a review.
- Renovate's branches (`renovate/…`) and PRs carry no Linear identifier, so they don't link to an issue. That is accepted for automated bumps; CLAUDE.md's "Link work to its issue" covers work people and agents do. Amended 2026-12-10 (ADR 33): issues are now GitHub issues, so read "Linear identifier" as an issue number; automated bumps still link to no issue.
- Renovate regenerates `pnpm-lock.yaml` itself. If the repo's strict engines (`engineStrict`, Node `^24.11.0`) trip it, the bump PR shows an artifacts error and the config gains a `constraints` entry.
- The Renovate App is installed only after the 0.11.0 catch-up bump (DEV-371) has merged, so Renovate's first PR is a real Balance patch, not the catch-up.
- Release numbers move faster: each Balance patch is a patch release, so patch versions say little about the size of a change.
