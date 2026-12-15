# Factory

**Removed on 2026-11-29.** The maintainer stopped the Factory after the pilot's one Run, which showed no major benefit over interactive sessions (the verdict and its evidence are on [DEV-326](https://linear.app/mendpara/issue/DEV-326)). It was removed in [DEV-351](https://linear.app/mendpara/issue/DEV-351), and its code is at the tag `factory-final`. This page is now history.

The Factory's vocabulary, the guidance for planning a spec it will build, the local edits to vendored skills, and what it has learnt. It starts from the spec [DEV-269](https://linear.app/mendpara/issue/DEV-269) (signed off 2026-11-27) and the decisions under its map, [DEV-247](https://linear.app/mendpara/issue/DEV-247). These terms live here, never in `CONTEXT.md`, which holds MyVGC's domain language. How the build went is in [Factory build rollout](factory-build-rollout.md).

## Vocabulary

As decided in [DEV-252](https://linear.app/mendpara/issue/DEV-252) (2026-11-26) and DEV-269.

- **Factory**: the host script `pnpm factory DEV-N`, in the `factory/` workspace, which turns a signed-off spec's tickets into merged PRs without the maintainer watching.
- **Acceptance criterion**: a numbered Given/When/Then statement under a user story in a spec, written `**AC-n.m**` (story n, criterion m), either Tested or Seen. It is fixed once the spec is signed off: changing one means signing the spec off again.
- **Tested criterion**: proven by a test that can fail, at the highest seam the spec's Testing Decisions name. The default.
- **Seen criterion**: only visible on screen, proven by a `pnpm screenshots` shot that the Reviewer judges against it. Marked `(Seen)` in the spec.
- **Sabotage**: the Reviewer's smallest compiling change to the code that breaks one criterion's behaviour, returned as a patch and a test command.
- **Replay**: the Factory applying a sabotage, running its tests, confirming they fail on an assertion (not a load or compile error), then undoing it and seeing them pass again.
- **Run**: one invocation of `pnpm factory` on a spec, from reading its frontier to the summary. Its log is in `.factory/runs/<yyyy-mm-dd-hhmm>-<spec id>/`.
- **Frontier**: the spec's sub-issues the Factory may take: open, labelled `ready-for-agent`, not `needs-human`, and blocked only by Done tickets, in Linear's manual order.
- **Implementer**: the agent step that builds a ticket in its sandbox. A new session on each ticket.
- **Reviewer**: the agent step, a fresh session each time, that judges the Implementer's work: a sabotage for each Tested criterion, a judgement of each Seen one's screenshots, and a verdict.
- **Push gate**: the Factory's own check before it pushes: a pass verdict, every replay confirmed, the host checks passing, and commits present.
- **Risky-path gate**: the required GitHub check, `risky-change-gate`, that holds a PR touching a risky path until the maintainer adds `approved` after the last push. Adding the label is the merge. `scripts/wait-for-checks.sh` exits 5 while it waits.
- **Fix round**: a second or third attempt after the push gate or CI fails, resuming the Implementer's session on a rising model. A ticket gets two.
- **Park**: handing a ticket the Factory can't finish to the maintainer: Todo with `needs-human`, its branch on a draft PR, and a Linear comment saying why. Swapping `needs-human` for `ready-for-agent` sends it back.

## Planning a spec

Planning stays with the maintainer, in interactive sessions: grilling, `/to-spec` and `/to-tickets`. The Factory doesn't set their model. Guidance from [DEV-254](https://linear.app/mendpara/issue/DEV-254) (2026-11-27): Opus 5.5 at high effort for grilling and the spec, and medium for writing tickets.

- `/to-spec` writes each criterion's bold ID and marks Seen ones, as the Factory reads them (`factory/src/criteria.ts` as of `jobanmendpara/myvgc@02489e0`).
- `/to-tickets` gives each ticket a bold `**Covers:**` line, which is how the Factory finds a ticket's criteria.
- Only the maintainer adds `signed-off`. `/to-tickets` and `pnpm factory` both refuse a spec without it. (Superseded 2026-12-11, ADR 47, `jobanmendpara/myvgc@7c6bd7b`: the `spec` and `signed-off` labels are retired; the maintainer's approval is given in conversation, and `/to-tickets` asks the user to confirm the criteria are final instead of refusing a spec without the label.)

## Paths to keep in step

As of `jobanmendpara/myvgc@02489e0`, the Factory's list of ADR 24 paths, which decides when it runs `pnpm accuracy` (`factory/src/accuracy.ts`), is a subset of the risky-path gate's inline list in `.github/workflows/risky-change-gate.yml` (the gate is still to be added in [DEV-289](https://linear.app/mendpara/issue/DEV-289)). Changing either list means checking the other. (Added 2026-12-14: the `factory/` workspace, with `factory/src/accuracy.ts` and `factory/src/criteria.ts`, was deleted on 2026-11-29 in DEV-351, `jobanmendpara/myvgc@52bc432`, so only the risky-path gate's list remains and there is nothing left to keep in step with it.)

On 2026-11-28 the gate's workflow was drafted on the branch `jobanmendpara/dev-289-add-the-risky-path-gate`, with the same risky paths as DEV-250's list. It becomes a required check once the maintainer adds it to `main`'s branch protection. (Superseded later on 2026-11-28: it merged in PR #503 as `jobanmendpara/myvgc@19d7648`, and the maintainer made `risky-change-gate` a required check on `main`, pinned to GitHub Actions, with `enforce_admins` off. See [Factory build rollout](factory-build-rollout.md).)

## Local edits to vendored skills

The skills in `.claude/skills` were installed from `mattpocock/skills` in `jobanmendpara/myvgc@d4956ef`. These edits are made in place. Reapply them after an upstream update.

- 2026-11-28, `to-spec` ([DEV-276](https://linear.app/mendpara/issue/DEV-276)): acceptance criteria under each user story, with bold `AC-n.m` IDs, Tested by default and `(Seen)` when marked. Also a "Human work" section of `H-n` items with "Done when" checks. The spec is labelled `spec` with no triage label, and never `signed-off`. Why: the Factory reads criteria by their bold IDs, and only the maintainer signs off ([DEV-252](https://linear.app/mendpara/issue/DEV-252), [DEV-260](https://linear.app/mendpara/issue/DEV-260)). (Superseded in part 2026-12-11, ADR 47: a spec is a Feature issue with no kind label, and neither `spec` nor `signed-off` exists any more.)
- 2026-11-28, `to-tickets` (DEV-276): refuses a `spec` without `signed-off`; gives each ticket a bold `**Covers:**` line and a link to the spec as its parent; refuses a breakdown that leaves a criterion uncovered; labels tickets `ready-for-agent`, or `ready-for-human` for the spec's Human work. Why: the Factory builds only from signed-off criteria, and finds each ticket's criteria through that line (DEV-252). (Superseded in part 2026-12-11, ADR 47: it no longer refuses on a label; it asks the user to confirm the criteria are final.)
- 2026-11-28, `retro` (DEV-276): takes a Factory retro bundle path (`.factory/retros/DEV-N/bundle.md`) as its source. After a bundle retro it files accepted changes as Linear issues, checks the Revisit list, and writes the spec's rollout page. Why: the retro after each spec starts from the bundle `pnpm factory retro DEV-N` writes, and never edits the Factory itself ([DEV-258](https://linear.app/mendpara/issue/DEV-258)).

- 2026-11-29, teardown (DEV-351): `retro` is back to the upstream version from `jobanmendpara/myvgc@d4956ef`. `to-spec` and `to-tickets` keep their acceptance criteria and Covers lines, reworded so they no longer mention the Factory.

- 2026-12-09, skill gaps ([DEV-491](https://linear.app/mendpara/issue/DEV-491)): after an audit against an outside set of ticket-pipeline commands, these local edits were made. `implement` branches off `origin/main` and runs the checks. `code-review` gives a verdict, runs the checks and has a re-review mode. `implement-spec` step 7 uses the new `fix-review`. `domain-modeling` sweeps for text an ADR made wrong and names `CONTEXT.md`. `pr` carries the issue line. Three skills are new and local only: `fix-review`, `plan-critic` and `cleanup`. Why: the Factory's removal left no checked review loop, plan check or branch cleanup. No orchestration was added.

## Lessons

Dated lessons from each spec's retro, appended, never rewritten.

- 2026-11-29, the pilot's one Run (DEV-115): a Run was never unattended. Each needed an interactive session to start it, watch it and fix the Factory, and that session cost more than the Run. The Factory's saving per ticket was tokens (about a third, with Sonnet as Implementer), not elapsed time or the maintainer's attention, and on tickets under about 30 interactive minutes there was little attention to save.

## Revisit

Deferred questions from the map, as listed in [DEV-258](https://linear.app/mendpara/issue/DEV-258) (2026-11-27). Each retro checks every item against its bundle and leaves a dated note or proposes a change. Only the maintainer widens what the Factory takes.

- **A Linear OAuth app**, in place of the maintainer's personal API key ([DEV-253](https://linear.app/mendpara/issue/DEV-253)).
- **Moving interactive sessions to the Factory's identity**, the `myvgc-factory` GitHub App ([DEV-256](https://linear.app/mendpara/issue/DEV-256)).
- **Fable 5.2 or Opus 5.5 at xhigh for the Reviewer**, only if the pilot shows the Reviewer missing a defect that later reaches `main`, trying Opus xhigh first ([DEV-254](https://linear.app/mendpara/issue/DEV-254)).
- **Switching to an API key** for the sandboxes, when a usage limit is hit more than once in a spec, when Runs become scheduled, or when usage credits would be needed anyway (DEV-254).
- **Third-party push notifications**, such as ntfy or Pushover ([DEV-259](https://linear.app/mendpara/issue/DEV-259)).
- **Widening what the Factory takes** ([DEV-255](https://linear.app/mendpara/issue/DEV-255)). (Added 2026-12-14: every item on this list is moot. The Factory was removed on 2026-11-29 (DEV-351), and from 2026-12-10 Linear is no longer the tracker (DEV-332, ADR 33, [Move to GitHub Issues](move-to-github-issues.md)), so the Linear OAuth item has no subject either.)

Related: [Factory build rollout](factory-build-rollout.md), [Factory pilot](factory-pilot.md), [Factory teardown](factory-teardown.md), [shipping flow](shipping-flow.md), [Move to GitHub Issues](move-to-github-issues.md) (PR #805 pointed the assembly-line and chief-of-staff skills at GitHub Issues, `jobanmendpara/myvgc@3d71010`), [2026-12-12 chief-of-staff round](chief-round-2026-12-12.md).
