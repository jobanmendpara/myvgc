# Factory pilot

**Removed on 2026-11-29.** The maintainer stopped the Factory after the pilot's one Run, which showed no major benefit over interactive sessions (the verdict and its evidence are on [DEV-326](https://linear.app/mendpara/issue/DEV-326)). It was removed in [DEV-351](https://linear.app/mendpara/issue/DEV-351), and its code is at the tag `factory-final`. This page is now history.

The record of the Factory's pilot: the pilot spec [DEV-314](https://linear.app/mendpara/issue/DEV-314), written for [DEV-307](https://linear.app/mendpara/issue/DEV-307) as step H-7 of the Factory spec [DEV-269](https://linear.app/mendpara/issue/DEV-269). The plan, the measures and the go, iterate or stop thresholds were decided in [DEV-255](https://linear.app/mendpara/issue/DEV-255) ("## Resolution" comment, 2026-11-27) and are cited here, not copied. The spec and its acceptance criteria are in Linear; this page holds the numbers. Factory vocabulary is in [Factory](factory.md).

## The spec

- On 2026-11-28 the chief-of-staff wrote the pilot spec with `/to-spec` and published it as DEV-314, labelled `spec` only, related to DEV-307 and DEV-255. It waits on the maintainer's `signed-off`; `/to-tickets` hasn't run. (Superseded 2026-11-28: the spec was turned into tickets later that day, DEV-323 and DEV-331 are its sub-issues, see the cut-down pilot claim below.)
- The same day the maintainer settled DEV-115's product question: a species the Opponent Brought at a Tournament counts as on their Opponent's Team for every counted Game against that Team there, in the bring-rate table only.
- The spec found one gap in the plan: as built, the Factory can't run a ticket without shipping it, so the paired Opus run on DEV-115 has no way to stay unmerged. It is the spec's human work H-2, and DEV-115 waits on it. (Superseded 2026-11-28: the paired run was dropped, see the cut-down pilot claim below.)

**Spec cost** (the maintainer's minutes for grilling, writing and signing off the spec, shared by both sides): not recorded yet.

- On 2026-11-28 the maintainer cut the pilot down, for now, to one end-to-end Factory Run of DEV-115 on the default models: Implementer Sonnet 5.5 medium, Reviewer Opus 5.5 high. There is no paired Opus run, no baseline compared and no 14-day verdict yet: the question is whether the Factory works from claim to a merged PR. The paired run's ticket DEV-323 and its copy DEV-331 are Canceled, and DEV-331 is out of DEV-314's sub-issues. The other pilot tickets stay open. Whether Opus would make a better Implementer default stays open (DEV-254).
- On 2026-11-29 the first Run of DEV-115 (`2026-11-29-1602-DEV-314`) claimed the ticket, then crashed making its sandbox: "UID mismatch: image 'sandcastle:myvgc' was built with UID 1000, but the expected UID is 501". The documented `docker build` command didn't pass the host user's IDs. The image was rebuilt with `--build-arg AGENT_UID=$(id -u) --build-arg AGENT_GID=$(id -g)`, the command in `CLAUDE.md` and the Dockerfile now says so, and running the same `pnpm factory` command again adopted the dead Run from its claim. (Superseded 2026-11-29: the Factory, the `.sandcastle/` Dockerfile and `CLAUDE.md`'s `pnpm factory` lines were removed later that day in DEV-351, `jobanmendpara/myvgc@52bc432`, so "now" no longer holds.)
- The same day its replays turned down test commands that the Reviewer had written correctly. The replay ran only commands matching a pattern with no comma, `’` or `é`, which this repo's test names use often. A refused command was logged like a sabotage the tests missed, with no reason, so the push gate failed 5 of 7 in round 0 and 2 of 7 in round 1, and the fix rounds only guessed at the cause. The Factory now lets those characters through, still refusing shell syntax, and says why each replay wasn't confirmed in the push gate, the fix round's prompt, run.json and the retro. (Superseded 2026-11-29: the Factory was removed in DEV-351, `jobanmendpara/myvgc@52bc432`, so it lets nothing through now.)

## Tickets

One row per pilot ticket, filled within a day of its merge. The measures are DEV-255's:

- **Minutes**: the maintainer's own minutes (spec, answering, reviewing, approving, merging), timed with a timer and entered by hand.
- **Elapsed**: start to merge, from Linear and GitHub timestamps.
- **Usage**: `/usage` session and weekly points, read before and after each Run or session, as the difference.
- **Fix rounds / CI failures**.
- **Judgement calls**: those left over after the merge.
- **Defects**: Bug issues traced back to the ticket within 14 days of the last pilot merge.
- **API $**: from `run.json`, Factory side only.

A Factory Run and an interactive session never overlap.

| Ticket | Kind | Side | Order | Minutes | Elapsed | Usage (session / weekly) | Fix rounds / CI failures | Judgement calls | Defects | API $ |
| -- | -- | -- | -- | -- | -- | -- | -- | -- | -- | -- |
| [DEV-115](https://linear.app/mendpara/issue/DEV-115) Count Brought species missing from an Opponent's Team | Core / Statistics | Factory (paired run dropped) | 1st of its pair | not timed | 43 min | 8% / 0% at 22:01 → 45% / 5% at 22:48 UTC: +37 / +5 across every session, the Run's share about 9 / 1 by token cost | 2 / 0 | [DEV-350](https://linear.app/mendpara/issue/DEV-350) | n/a, pilot stopped | 2.72 |
| [DEV-141](https://linear.app/mendpara/issue/DEV-141) Check Statistics responses against a shared Zod schema | Core / Statistics | Baseline, interactive | 2nd of its pair | | | | | | | n/a |
| [DEV-105](https://linear.app/mendpara/issue/DEV-105) Default the Teamsheet's Battle Team box to the Replica Team ID | API / Teamsheet | Baseline, interactive | 1st of its pair | | | | | | | n/a |
| [DEV-156](https://linear.app/mendpara/issue/DEV-156) Put a Replica Team ID read from a Teamsheet PDF in its own field | API / Teamsheet | Factory | 2nd of its pair | | | | | | | |
| [DEV-237](https://linear.app/mendpara/issue/DEV-237) Name each "Change" button in the build editor after its field | UI | Factory, no baseline | last | | | | | | | |


(Added 2026-12-14, each DEV-N to PR pairing checked by title with `gh`: DEV-115 merged in PR #562 (`jobanmendpara/myvgc@c7e3856`, 2026-11-29); DEV-141 merged as interactive work in PR #568 (`jobanmendpara/myvgc@f6202b1`, 2026-11-29); DEV-237 merged as interactive work in PR #777 (`jobanmendpara/myvgc@0cc499c`, 2026-12-05).)

## The paired Sonnet/Opus run on DEV-115

From [DEV-254](https://linear.app/mendpara/issue/DEV-254): the Implementer runs twice from the same base, on Sonnet 5.5 medium and Opus 5.5 medium, and only the Sonnet PR ships. Sonnet stays the default unless Opus clearly passes first review more often.

| Implementer | First review passed | Fix rounds | Defects caught | JSONL tokens → API $ | `/usage` 5-hour / weekly | Wall-clock |
| -- | -- | -- | -- | -- | -- | -- |
| Sonnet 5.5 medium (ships) | | | | | | |
| Opus 5.5 medium (doesn't ship) | | | | | | |

(Superseded later on 2026-11-28: the paired run was dropped, see "The spec" above.) How the Opus run is kept from shipping (H-2, [DEV-321](https://linear.app/mendpara/issue/DEV-321)): settled on 2026-11-28 with no change to the Factory, using a throwaway copy of the ticket, as of `jobanmendpara/myvgc@eee7b20`.

- **Why a copy.** A Run that passes the push gate pushes, opens the PR and queues auto-merge in one go. Its claim moves the ticket to In Progress, so a second Run would refuse it, and both Runs would share the ticket's branch.
- **The copy** is [DEV-331](https://linear.app/mendpara/issue/DEV-331), a sub-issue of DEV-314 with DEV-115's description and `**Covers:**` line, labelled `ready-for-agent`. While it is open, every pilot Run uses `--only`, since a Run of the whole frontier would take DEV-331 too.
- **The order.**
  1. Note `origin/main`'s commit, and merge nothing until the Sonnet Run has started.
  2. Start a script (no model, so it adds no usage) that cancels auto-merge on DEV-331's PR whenever it is queued, polling every 5 seconds. It keeps watching because a CI fix round queues auto-merge again.
  3. Run `pnpm factory DEV-314 --only DEV-331 --implementer opus-5-5`, reading `/usage` before and after.
  4. Once that Run ends, stop the script, close DEV-331's PR with its branch, move DEV-331 to Canceled and take it out of DEV-314's sub-issues, so no later Run adopts it.
  5. With `origin/main` still at the same commit, run `pnpm factory DEV-314 --only DEV-115`, which ships.
- **A quirk to expect.** `scripts/wait-for-checks.sh` exits 0 when the checks pass and no auto-merge is queued, so the Opus Run reports DEV-331 as merged although its PR never merges. Its `run.json` up to the push is what the comparison uses.

## What the first Run checks

From [DEV-253](https://linear.app/mendpara/issue/DEV-253), the things the DEV-173 spike left untested. Each gets a dated outcome.

- Two sandboxes at once: not checked yet.
- `pnpm screenshots` in the container: not checked yet. If it fails, making it work becomes a pilot task before DEV-237's Run.
- Sandcastle's `resumeSession` on a different model: not checked yet.

## Verdict

Judged 14 days after the last pilot merge, against DEV-255's go, iterate and stop thresholds. DEV-237 has no baseline: it counts towards the merges and parks, and its minutes and usage aren't compared. Not judged yet.

On 2026-11-29 the maintainer stopped the pilot after DEV-115, before the 14-day verdict: the Run showed no major benefit over interactive sessions, and DEV-156, DEV-237 and the baselines couldn't plausibly show one. The verdict and its evidence are on [DEV-326](https://linear.app/mendpara/issue/DEV-326); the teardown is [DEV-351](https://linear.app/mendpara/issue/DEV-351). DEV-156, DEV-237, DEV-141 and DEV-105 went back to the backlog as interactive work.

Related: [Factory](factory.md), [Factory build rollout](factory-build-rollout.md), [Factory teardown](factory-teardown.md), [shipping flow](shipping-flow.md).
