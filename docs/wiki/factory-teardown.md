# Factory teardown

How to remove the Factory if the pilot's verdict ([DEV-326](https://linear.app/mendpara/issue/DEV-326), judged against [DEV-255](https://linear.app/mendpara/issue/DEV-255)) is stop. Written on 2026-11-28 at the maintainer's request, before the pilot's first Run, from the repo as of `jobanmendpara/myvgc@6f32c54`. Check each step against the repo of the day: anything added to the Factory after that commit isn't listed here.

Nothing in MyVGC itself depends on the Factory. The pilot's own changes (DEV-115, DEV-156, DEV-237, DEV-141 and DEV-105) are ordinary MyVGC improvements, and they stay. Expect about an hour in an interactive session for the repo, and about 10 minutes by hand for the rest.

## 1. Decide what to keep

Two parts help interactive work too. Choose before starting:

- **The risky-path gate**: the required `risky-change-gate` check, which holds a PR touching migrations, `docs/adr/`, ADR 24 reading files or `.github/` until the maintainer adds `approved`, whoever opened it. It came with exit 5 in `scripts/wait-for-checks.sh` ([DEV-273](https://linear.app/mendpara/issue/DEV-273), [DEV-289](https://linear.app/mendpara/issue/DEV-289)). Keeping it means keeping step 3 below undone.
- **The skill edits** to `to-spec` and `to-tickets` ([DEV-276](https://linear.app/mendpara/issue/DEV-276), `jobanmendpara/myvgc@37bac09`): acceptance criteria with `AC-n.m` IDs and Covers lines are useful in any spec. Keeping them means skipping step 4 below.

## 2. The repo: remove the Factory (one PR)

Branch off `origin/main` and ship it through the Shipping flow in CLAUDE.md. Title it after a Linear issue for the teardown, labelled Chore.

- [ ] Stop any Run first, and check no ticket is In Progress with a "🏭 Factory: Claimed by factory Run" comment.
- [ ] Delete the `factory/` workspace (as of `6f32c54`, about 40 files and 9,500 lines).
- [ ] Delete `.sandcastle/`'s committed files, `Dockerfile` and `.gitignore`. The untracked `.env`, `logs/`, `worktrees/`, `spike-out/` and `node_modules/` are cleaned up in step 5.
- [ ] Remove `factory` from `pnpm-workspace.yaml` and the `factory` script from the root `package.json`, then run `pnpm install` to update `pnpm-lock.yaml`.
- [ ] Remove the `/.factory/` line from `.gitignore`, and any `.sandcastle/` lines.
- [ ] CLAUDE.md:
  - the `factory` entry under Layout;
  - the `pnpm factory` entry under Commands;
  - in Shipping, the exit 5 wording, only if the gate goes too (step 3).
- [ ] `.claude/skills/pr/SKILL.md`: the sentence about the Factory's PRs pushing screenshots to `factory-screenshots`.
- [ ] `docs/wiki/factory.md`: keep the page, since the wiki is a history. Add a dated line at the top saying the Factory was removed, citing the verdict and the PR. Do the same in `docs/wiki/factory-build-rollout.md` and `docs/wiki/factory-pilot.md`, and update their lines in `docs/wiki/index.md`.
- [ ] Run `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test` before pushing.

## 3. The risky-path gate (only if it goes too)

- [ ] In GitHub, Settings → Branches → `main`'s protection rule: remove `risky-change-gate` from the required checks, leaving `check` and `smoke / smoke`. Do this before merging the PR below, or no PR can merge.
- [ ] In the same PR as step 2, or one of its own:
  - delete `.github/workflows/risky-change-gate.yml`;
  - remove exit 5 from `scripts/wait-for-checks.sh`, with its comment block and tests (`scripts/wait-for-checks.test.ts`);
  - update CLAUDE.md's Shipping section and `docs/wiki/shipping-flow.md` with a dated line;
  - remove "Paths to keep in step" from `docs/wiki/factory.md`'s current claims, with a dated note.
- [ ] Retire the `approved` label in GitHub if nothing else uses it.

## 4. The skill edits (only if they go too)

`docs/wiki/factory.md`, "Local edits to vendored skills", lists each edit and why. Either reapply the upstream `mattpocock/skills` versions of `to-spec`, `to-tickets` and `retro`, or revert the parts of `jobanmendpara/myvgc@37bac09` that touch `.claude/skills/`. Add a dated line to that section either way.

## 5. By hand, outside the repo

- [ ] **The GitHub App**: on GitHub, Settings → Applications → Installed GitHub Apps → `myvgc-factory` → Uninstall. Then Settings → Developer settings → GitHub Apps → `myvgc-factory` → Delete GitHub App.
- [ ] **Its key and IDs**: delete `~/.config/myvgc-factory/` (`app.pem` and `config.env`).
- [ ] **The Linear API key**: in Linear, Settings → Security & access → Personal API keys, revoke the key `config.env` held.
- [ ] **The Claude token**: revoke the token from `claude setup-token` that `.sandcastle/.env` holds (claude.ai → Settings → Claude Code), then delete what's left of `.sandcastle/` in the checkout.
- [ ] **Run logs**: delete `.factory/` in the checkout, after saving anything the retro or the verdict still needs.
- [ ] **The screenshot branch**: if it exists, delete it with `git push origin --delete factory-screenshots`.
- [ ] **Docker**: `docker image rm sandcastle:myvgc`, then `docker image prune` for leftover layers.

## 6. Linear

- [ ] Retire the labels only the Factory used: `ready-for-agent`, `needs-human`, `spec` and `signed-off`. The Agent group's `needs-triage`, `needs-info` and `ready-for-human` can stay for interactive triage.
- [ ] Cancel any open ticket still labelled `ready-for-agent`, or relabel it for interactive work.
- [ ] If DEV-331 (the paired run's throwaway copy) is still open, cancel it.
- [ ] Add a "## Resolution" comment to DEV-326 linking the teardown PR, and close DEV-314 and DEV-269's open sub-issues.

Related: [Factory](factory.md), [Factory pilot](factory-pilot.md), [shipping flow](shipping-flow.md).
