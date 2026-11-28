# Factory pilot

The record of the Factory's pilot: the pilot spec [DEV-314](https://linear.app/mendpara/issue/DEV-314), written for [DEV-307](https://linear.app/mendpara/issue/DEV-307) as step H-7 of the Factory spec [DEV-269](https://linear.app/mendpara/issue/DEV-269). The plan, the measures and the go, iterate or stop thresholds were decided in [DEV-255](https://linear.app/mendpara/issue/DEV-255) ("## Resolution" comment, 2026-11-27) and are cited here, not copied. The spec and its acceptance criteria are in Linear; this page holds the numbers. Factory vocabulary is in [Factory](factory.md).

## The spec

- On 2026-11-28 the chief-of-staff wrote the pilot spec with `/to-spec` and published it as DEV-314, labelled `spec` only, related to DEV-307 and DEV-255. It waits on the maintainer's `signed-off`; `/to-tickets` hasn't run.
- The same day the maintainer settled DEV-115's product question: a species the Opponent Brought at a Tournament counts as on their Opponent's Team for every counted Game against that Team there, in the bring-rate table only.
- The spec found one gap in the plan: as built, the Factory can't run a ticket without shipping it, so the paired Opus run on DEV-115 has no way to stay unmerged. It is the spec's human work H-2, and DEV-115 waits on it.

**Spec cost** (the maintainer's minutes for grilling, writing and signing off the spec, shared by both sides): not recorded yet.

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
| [DEV-115](https://linear.app/mendpara/issue/DEV-115) Count Brought species missing from an Opponent's Team | Core / Statistics | Factory (paired Sonnet/Opus run) | 1st of its pair | | | | | | | |
| [DEV-141](https://linear.app/mendpara/issue/DEV-141) Check Statistics responses against a shared Zod schema | Core / Statistics | Baseline, interactive | 2nd of its pair | | | | | | | n/a |
| [DEV-105](https://linear.app/mendpara/issue/DEV-105) Default the Teamsheet's Battle Team box to the Replica Team ID | API / Teamsheet | Baseline, interactive | 1st of its pair | | | | | | | n/a |
| [DEV-156](https://linear.app/mendpara/issue/DEV-156) Put a Replica Team ID read from a Teamsheet PDF in its own field | API / Teamsheet | Factory | 2nd of its pair | | | | | | | |
| [DEV-237](https://linear.app/mendpara/issue/DEV-237) Name each "Change" button in the build editor after its field | UI | Factory, no baseline | last | | | | | | | |

## The paired Sonnet/Opus run on DEV-115

From [DEV-254](https://linear.app/mendpara/issue/DEV-254): the Implementer runs twice from the same base, on Sonnet 5.5 medium and Opus 5.5 medium, and only the Sonnet PR ships. Sonnet stays the default unless Opus clearly passes first review more often.

| Implementer | First review passed | Fix rounds | Defects caught | JSONL tokens → API $ | `/usage` 5-hour / weekly | Wall-clock |
| -- | -- | -- | -- | -- | -- | -- |
| Sonnet 5.5 medium (ships) | | | | | | |
| Opus 5.5 medium (doesn't ship) | | | | | | |

How the Opus run is kept from shipping (H-2): not settled yet.

## What the first Run checks

From [DEV-253](https://linear.app/mendpara/issue/DEV-253), the things the DEV-173 spike left untested. Each gets a dated outcome.

- Two sandboxes at once: not checked yet.
- `pnpm screenshots` in the container: not checked yet. If it fails, making it work becomes a pilot task before DEV-237's Run.
- Sandcastle's `resumeSession` on a different model: not checked yet.

## Verdict

Judged 14 days after the last pilot merge, against DEV-255's go, iterate and stop thresholds. DEV-237 has no baseline: it counts towards the merges and parks, and its minutes and usage aren't compared. Not judged yet.

Related: [Factory](factory.md), [Factory build rollout](factory-build-rollout.md), [shipping flow](shipping-flow.md).
