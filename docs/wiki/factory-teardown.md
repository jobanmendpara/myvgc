# Factory teardown

**Used on 2026-11-29** for [DEV-351](https://linear.app/mendpara/issue/DEV-351), after the maintainer stopped the Factory ([DEV-326](https://linear.app/mendpara/issue/DEV-326)). Kept: the risky-path gate and the `to-spec` and `to-tickets` edits. Dropped: sabotage replays. The steps were checked against `jobanmendpara/myvgc@c7e3856`; nothing added since `1c869f7` needed a step of its own.

How to remove the Factory if it is stopped: before the pilot runs, or by the pilot's verdict ([DEV-326](https://linear.app/mendpara/issue/DEV-326), judged against [DEV-255](https://linear.app/mendpara/issue/DEV-255)). Written on 2026-11-28 at the maintainer's request, before the pilot's first Run, from the repo as of `jobanmendpara/myvgc@6f32c54`, and checked against `jobanmendpara/myvgc@1c869f7` the same day. Check each step against the repo of the day: anything added to the Factory after that commit isn't listed here.

Nothing in MyVGC itself depends on the Factory. The pilot's tickets (DEV-115, DEV-156, DEV-237, DEV-141 and DEV-105) are ordinary MyVGC work: any already merged stay, and any not yet built go back to the backlog (step 6). Expect about an hour in an interactive session for the repo, and about 10 minutes by hand for the rest.

## 1. Record the decision and choose what to keep

- [ ] Write down why it stopped. After the pilot, that is DEV-326's verdict. Before it, write it as a "## Resolution" comment on DEV-314 and as a dated Verdict line in `docs/wiki/factory-pilot.md` ("not run"), and cancel DEV-326. No ADR covers the Factory (its decisions are DEV-247's Linear tickets), so stopping needs no new ADR.

Three parts help interactive work too. Choose before starting:

- **The risky-path gate**: the required `risky-change-gate` check, which holds a PR touching migrations, `docs/adr/`, ADR 24 reading files or `.github/` until the maintainer adds `approved`, whoever opened it. It came with exit 5 in `scripts/wait-for-checks.sh` ([DEV-273](https://linear.app/mendpara/issue/DEV-273), [DEV-289](https://linear.app/mendpara/issue/DEV-289)). Keeping it means skipping step 3.
- **The `to-spec` and `to-tickets` edits** ([DEV-276](https://linear.app/mendpara/issue/DEV-276), `jobanmendpara/myvgc@37bac09`): acceptance criteria with `AC-n.m` IDs and Covers lines are useful in any spec. Keeping them means keeping the `spec` and `signed-off` labels (step 6), and rewording their two mentions of the Factory (step 4). The `retro` edit goes either way: it reads the Factory's retro bundle. (Superseded in part 2026-12-11, ADR 47, `jobanmendpara/myvgc@7c6bd7b`: the `spec` and `signed-off` labels are retired, so there is no label to keep.)
- **Sabotage replays**: interactive PRs replay a sabotage for each criterion, but the replay script lives only in an old session's scratchpad (`factory-tools/`). Keeping replays means adding a script to `scripts/` with a test, and naming it in the `pr` skill. This can be its own PR later.

## 2. The repo: remove the Factory (one PR)

Branch off `origin/main` and ship it through the Shipping flow in CLAUDE.md. Title it after a Linear issue for the teardown, labelled Chore.

- [ ] Stop any Run first, and check no ticket is In Progress with a "🏭 Factory: Claimed by factory Run" comment.
- [ ] Close any open PR from `app/myvgc-factory` (`gh pr list --author app/myvgc-factory`), deleting its branch.
- [ ] Tag the last commit with the Factory in it, such as `git tag factory-final origin/main && git push origin factory-final`, so the code stays one checkout away after the branches below go.
- [ ] Delete the `factory/` workspace (as of `6f32c54`, about 40 files and 9,500 lines).
- [ ] Delete `.sandcastle/`'s committed files, `Dockerfile` and `.gitignore`. The untracked `.env`, `logs/`, `worktrees/`, `spike-out/` and `node_modules/` are cleaned up in step 5.
- [ ] Remove `factory` from `pnpm-workspace.yaml` and the `factory` script from the root `package.json`, then run `pnpm install` to update `pnpm-lock.yaml`.
- [ ] Remove the `/.factory/` lines (with their comment) from `.gitignore`.
- [ ] CLAUDE.md:
  - the `factory` entry under Layout;
  - the `pnpm factory` entry under Commands;
  - in Shipping, the exit 5 wording, only if the gate goes too (step 3).
- [ ] `.claude/skills/pr/SKILL.md`: the sentence about the Factory's PRs pushing screenshots to `factory-screenshots`.
- [ ] If the gate stays: the comment at the top of `.github/workflows/risky-change-gate.yml` names the Factory's GitHub App and `factory/src/accuracy.ts`. Reword it to stand alone. The file is a risky path, so the PR then waits on `approved`.
- [ ] `docs/wiki/factory.md`: keep the page, since the wiki is a history. Add a dated line at the top saying the Factory was removed, citing the decision and the PR. Do the same in `docs/wiki/factory-build-rollout.md`, `docs/wiki/factory-pilot.md` and this page, and update their lines in `docs/wiki/index.md`.
- [ ] Run `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test` before pushing.

## 3. The risky-path gate (only if it goes too)

- [ ] In GitHub, Settings → Branches → `main`'s protection rule: remove `risky-change-gate` from the required checks, leaving `check` and `smoke / smoke`. Do this before merging the PR below, or no PR can merge.
- [ ] In the same PR as step 2, or one of its own:
  - delete `.github/workflows/risky-change-gate.yml`;
  - remove exit 5 from `scripts/wait-for-checks.sh`, with its comment block and tests (`scripts/wait-for-checks.test.ts`);
  - update CLAUDE.md's Shipping section and `docs/wiki/shipping-flow.md` with a dated line;
  - remove "Paths to keep in step" from `docs/wiki/factory.md`'s current claims, with a dated note.
- [ ] Retire the `approved` label in GitHub if nothing else uses it.

## 4. The skill edits

`docs/wiki/factory.md`, "Local edits to vendored skills", lists each edit and why. Add a dated line to that section for whatever changes here.

- [ ] `retro`, always: reapply the upstream `mattpocock/skills` version, or revert the part of `jobanmendpara/myvgc@37bac09` that touches it. Its bundle source, Revisit list and rollout-page steps need the Factory.
- [ ] `to-spec` and `to-tickets`, if kept: reword the sentence in each that says the Factory reads the criteria or takes the tickets in order, so it gives the reason without the Factory. If they go, revert them the same way as `retro`.

## 5. By hand, outside the repo

- [ ] **The GitHub App**: on GitHub, Settings → Applications → Installed GitHub Apps → `myvgc-factory` → Uninstall. Then Settings → Developer settings → GitHub Apps → `myvgc-factory` → Delete GitHub App.
- [ ] **Its key and IDs**: delete `~/.config/myvgc-factory/` (`app.pem` and `config.env`).
- [ ] **The Linear API key**: in Linear, Settings → Security & access → Personal API keys, revoke the key `config.env` held, if nothing else uses it.
- [ ] **The Claude token**: revoke the token from `claude setup-token` that `.sandcastle/.env` holds, then delete what's left of `.sandcastle/` in the checkout.
- [ ] **Run logs**: delete `.factory/` in the checkout, after saving anything the retro or the verdict still needs.
- [ ] **Branches**: delete `factory-screenshots` if it exists, and the merged Factory branches still on GitHub. As of 2026-11-28 those were `chore/factory-pilot-page`, `chore/factory-teardown-steps`, `jobanmendpara/factory-wait-limit`, `wiki/factory-screenshots-decision` and `wiki/factory-setup-done`. The spike branches `prototype/sandcastle-spike` and `research/sandcastle-docker` are cited by the wiki: keep them, or tag them before deleting.
- [ ] **Docker**: `docker image rm sandcastle:myvgc`, then `docker image prune` for leftover layers.

## 6. Linear

Do these in order: closing DEV-314 while the pilot's tickets are still its sub-issues would close real MyVGC work. (Added 2026-12-14: from 2026-12-10 Linear is no longer the tracker (DEV-332, ADR 33), so this step is history, the record of what was done in Linear on 2026-11-29; see [Move to GitHub Issues](move-to-github-issues.md).)

- [ ] Take the pilot's unbuilt tickets (any of DEV-115, DEV-156, DEV-237, DEV-141 and DEV-105 still open) out of DEV-314's sub-issues, swap `ready-for-agent` for `ready-for-human` where it's set, and leave them in the backlog. Their Covers lines can stay.
- [ ] If DEV-331 (the paired run's throwaway copy) is still open, cancel it.
- [ ] Cancel any other open ticket still labelled `ready-for-agent` that was written for the Factory, or relabel it for interactive work.
- [ ] Retire `needs-human`, which only the Factory used. Keep `ready-for-agent`: the `triage` skill uses it, with `needs-triage`, `needs-info` and `ready-for-human`. Retire `spec` and `signed-off` only if the `to-spec` and `to-tickets` edits went (step 4). (Superseded 2026-12-11, ADR 47: both labels are retired whatever happened to the edits.)
- [ ] Add a "## Resolution" comment to DEV-314 (or DEV-326, after a pilot) linking the teardown PR. Then close DEV-314, DEV-307 and DEV-269's open sub-issues, such as DEV-275, as Canceled.

Related: [Factory](factory.md), [Factory pilot](factory-pilot.md), [Factory build rollout](factory-build-rollout.md), [shipping flow](shipping-flow.md), [Move to GitHub Issues](move-to-github-issues.md).
