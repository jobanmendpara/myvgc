# Pokédex round, 2026-11-29

Four issues started in parallel on 2026-11-29, after DEV-298 (the Pokédex page, PR #557) and DEV-115 merged. Part of the map [DEV-261](https://linear.app/mendpara/issue/DEV-261), plus the Statistics follow-up DEV-141.

## How they ran

- On 2026-11-29 the maintainer asked for each issue in its own Rex tab rather than as background subagents. The chief-of-staff opened four tabs in the `Implementation` session, each running `claude -w dev-<n> -n DEV-<n> --model opus --permission-mode auto` with a short brief. This is the first round run as interactive tabs since the Factory was removed (DEV-351), so the maintainer can talk to each session directly.
- The briefs gave each session its Linear branch name, the prototype branch, the [parallel agents](parallel-agents.md) shell rule, the [preview](preview.md) screenshot rule and the [shipping flow](shipping-flow.md).

| Issue | Prototype | Expected overlap |
| -- | -- | -- |
| [DEV-301](https://linear.app/mendpara/issue/DEV-301) Types page (Chart) | `prototype/dev-266-types-page` A | Pokédex tabs, with DEV-299 |
| [DEV-299](https://linear.app/mendpara/issue/DEV-299) Move, item and ability entries | `prototype/dev-264-pokedex-entries` | Pokédex tabs (DEV-301), species entry (DEV-302) |
| [DEV-302](https://linear.app/mendpara/issue/DEV-302) Build editor columns (Whole form) | `prototype/dev-267-three-column-editor` A | species entry, with DEV-299 |
| [DEV-141](https://linear.app/mendpara/issue/DEV-141) Statistics response Zod schema | none | none |

- DEV-141 was planned as an interactive baseline for the [Factory pilot](factory-pilot.md); with the pilot stopped on 2026-11-29 (DEV-326), the brief dropped the DEV-322 timing.

- On 2026-11-29, about 14 minutes in, the DEV-141 session was stuck in a `pgrep -f` wait loop that matched itself. At the maintainer's request the chief-of-staff pressed Esc in its tab and sent it a corrected instruction; it went on to run `pnpm test` and typecheck. See [parallel agents](parallel-agents.md).

## Outcomes

- On 2026-11-29 (02:51 UTC on 2026-11-30) DEV-301 merged as PR #567 (`jobanmendpara/myvgc@ca6cc45`). Left undone by choice: hover doesn't recolour the coloured cells (as in the prototype), and picks are lost on reload. (Superseded in part 2026-11-30: DEV-352 keeps the picked types in `sessionStorage`, PR #586, `jobanmendpara/myvgc@80e035f`, see below.)
- DEV-141 merged as PR #568 (`jobanmendpara/myvgc@f6202b1`) at 03:01 UTC. The session proposed parsing every web query against a schema (ADR 17 or a new ADR) and a Decision on rejecting unknown fields; the maintainer asked it to file the first as a Decision issue.
- DEV-302 merged as PR #569 (`jobanmendpara/myvgc@cf5b126`) at 03:05 UTC. It widened `PokedexSpeciesEntry.vue`'s compact entry to `w-full max-w-80`. Proposed follow-ups: measure the columns' height from the layout instead of `100vh - 9rem`, a smoke test that switches slots with the columns open, and a shared wrapper for the Team builder pages' width limit.
- DEV-299 opened PR #570, which passed every check but amends ADR 17 (every move's accuracy in the Pokédex details), so `wait-for-checks.sh` exited 5. The maintainer added the `approved` label, and it merged on 2026-11-30 at 09:42 UTC (`jobanmendpara/myvgc@249128c`), about 6.5 hours after its checks passed. The 30-minute check-ins in that time all reported no change.
- On 2026-11-30 the maintainer found a bug in DEV-301's chart: both picked types highlight a column, where one should highlight its column and the other its row. The chief-of-staff filed it as [DEV-360](https://linear.app/mendpara/issue/DEV-360) (Bug, assuming the second pick takes the row) and opened a sixth tab for it, with the `pgrep -f` rule in its brief.
- DEV-360 merged on 2026-11-30 at 09:59 UTC as PR #581 (`jobanmendpara/myvgc@99c12f6`), about 14 minutes after its tab opened. The highlight rule moved into `apps/web/app/lib/type-chart.ts` (as of that commit) with a unit test written to fail first, and the smoke test checks the picked column and row. Proposed follow-ups: update DEV-301's description, which still says picked types' columns are highlighted; decide whether a third pick should swap the row and column roles (it does: picking Fire after Water and Ground drops Water, so Ground becomes the column); and outline the crossing cell, which a 2, ½ or 0 colour hides.
- On 2026-11-30 the maintainer asked for DEV-352 and DEV-362 in their own tabs, in parallel, though both change the chart's cells. The briefs named the other session and asked each to keep its styling separate.
- DEV-362 merged at 11:19 UTC as PR #585 (`jobanmendpara/myvgc@7abd676`): the crossing cell gets an outline. Its agent found that the example in the issue, and in the DEV-360 line above, was wrong: Water then Ground crosses on Ground attacking Water, which is ×1 (blank), not a red ½. The chief-of-staff had copied it from the DEV-360 session's report unchecked, and corrected DEV-362's description. Proposed follow-up, not filed as of 2026-11-30: on a phone, scroll the chart to the picked column, since a column far right (Ghost) starts off-screen.
- DEV-352 merged at 11:29 UTC as PR #586 (`jobanmendpara/myvgc@80e035f`), rebased over #585: a lit coloured cell gets an inset frame of the tint, and the picked types (on the Types page and the Pokémon tab's filter, its own decision) are kept in `sessionStorage`. Both PRs use an inset `box-shadow`; as of `jobanmendpara/myvgc@80e035f`, `TypeChart.vue` gives the crossing cell its own band in place of the frame. At the maintainer's yes, the session filed DEV-373 (Refactor: one lit rule for headers and cells, and matching storage keys), to do with DEV-305. It proposed, unfiled, that the Moves tab's filters survive a reload too.

## Lessons

- On 2026-11-30, the exit-5 wait on #570 took longer than all four builds together. A round that touches an ADR or another risky path could tell the maintainer at the start, so the label can be added soon after the checks pass.

Related: [parallel agents](parallel-agents.md), [shipping flow](shipping-flow.md), [Factory pilot](factory-pilot.md), [preview](preview.md).
