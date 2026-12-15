# Statistics rollout

DEV-56, the Statistics page, and its follow-ups DEV-60 and DEV-61.

| Issue | What | Status (dated) |
| --- | --- | --- |
| DEV-56 | A Statistics page by species faced and by Lead | Merged in PR #88, `jobanmendpara/myvgc@9aa42e3` (2026-11-11) |
| DEV-60 | See the Rounds and Games behind a statistic | Merged in PR #149, `jobanmendpara/myvgc@634fed0` (2026-11-12) |
| DEV-61 | Statistics on the Opponent's side of Games | Merged in PR #160, `jobanmendpara/myvgc@319cadd` (2026-11-12) |

## Notes

- On 2026-11-12 DEV-60 and DEV-61 were found sitting under DEV-38 and moved out to relate to DEV-56 (see [team reading rollout](team-reading-rollout.md)).
- On 2026-11-12 DEV-60 and DEV-61 ran one after the other, not side by side, because both change the Statistics page. See the [2026-11-12 Todo round](todo-round-2026-11-12.md).
- As of `jobanmendpara/myvgc@634fed0` (DEV-60, 2026-11-12), each Statistics row carries `counted` (`{ round }` or `{ round, game }`), the response has a shared `rounds` lookup, and `StatisticsCounted.vue` with `countedListing()` in `apps/web/app/lib/format.ts` lists the Rounds or Games behind a row. It was built so DEV-61 could reuse it for the Opponent's side.
- As of `jobanmendpara/myvgc@319cadd` (DEV-61, 2026-11-12), the page adds tables for the Opponent's Brought Pokémon, the Opponent's Leads and Lead pairs, and how often each species on an Opponent's Team was Brought. They follow DEV-56's counting rules, each has a coverage line, and each row has the DEV-60 click-through. See PR #160 for the details.
- Follow-ups filed on 2026-11-12, all in Backlog that day: DEV-113 (build Round links in one place), DEV-114 (smoke test the Statistics page), DEV-115 (count Brought species missing from a partly recorded Opponent's Team) and DEV-116 (drive the Statistics tables from one list).
- On 2026-11-14 DEV-114 was merged in PR #175 (`jobanmendpara/myvgc@9911ca6`) by a single background implementer. As of that commit, `e2e/tests/smoke.spec.ts` has a test that logs a 2-1 Round, opens `/statistics?regulation=all` (so the test doesn't depend on today's Regulation), checks one row on Species faced and one on the Opponent's Brought Pokémon, and follows the click-through to the Round and its Games. The agent reported no environment trouble: Node 24, pnpm, SSH push and `scripts/wait-for-checks.sh` worked as briefed. The Linear–GitHub integration moved DEV-114 to Done on merge. (Superseded 2026-12-10: the Linear-GitHub sync was turned off at the cutover to GitHub Issues, DEV-332, ADR 33, see [Move to GitHub Issues](move-to-github-issues.md).)
- On 2026-11-14 the chief-of-staff filed the agent's suggested follow-up as DEV-127 (share sign-up and Tournament setup across the smoke tests), in Backlog that day.
- On 2026-11-16 the lint found three of those follow-ups merged on 2026-11-15, which supersedes their "Backlog" status above: DEV-113 in PR #190 (`jobanmendpara/myvgc@946dac7`), DEV-116 in PR #194 (`jobanmendpara/myvgc@3154112`) and DEV-127 in PR #191 (`jobanmendpara/myvgc@b535004`). See the [2026-11-15 Refactor round](refactor-round-2026-11-15.md). As of `jobanmendpara/myvgc@138630b`, no merged commit mentions DEV-115, so it is still open as far as git history shows. (Superseded 2026-12-14: DEV-115 merged on 2026-11-29 in PR #562, `jobanmendpara/myvgc@c7e3856`, as the Factory pilot's one Run, see [Factory pilot](factory-pilot.md); the PR title matches the issue's.)

Related: [2026-11-12 Todo round](todo-round-2026-11-12.md), [shipping flow](shipping-flow.md), [Factory pilot](factory-pilot.md), [Move to GitHub Issues](move-to-github-issues.md).
