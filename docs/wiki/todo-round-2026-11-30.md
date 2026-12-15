# Todo round, 2026-11-30

On 2026-11-30 (evening, CST) the maintainer asked for every DEV issue in Todo to be worked in new Rex tabs in the chief-of-staff's session (`todo-ticket-sweep`), at most three at once. Follow-ups are filed by the chief-of-staff and their IDs reported; a session that needs the maintainer's decision pauses until the answer comes.

## How it runs

- Each tab runs `claude -w dev-<n> -n DEV-<n> --model opus --permission-mode auto` through a `sh -c` that puts Node 24 first on `PATH`, the fix for the Node 23 tabs seen in the [Balance patches round](balance-patches-round-2026-11-30.md).
- New on 2026-11-30: each session keeps a status file (`STATE: working | needs-decision | waiting-approved | merged | blocked`) in the chief-of-staff's scratchpad, and a Monitor reports each change. Sessions list follow-ups in that file instead of filing them. A 30-minute cron captures the tabs as a fallback.
- Reserved numbers in every brief (lesson from the Balance patches round): ADR 33 for DEV-333, next free ADR 37, next migration 0018 (DEV-391).

## Order

Waves are chosen so sessions running together share few files.

| Issue | Area | Starts after | Risky |
| -- | -- | -- | -- |
| DEV-303 Detail tooltips (Short card) | tooltips | wave 1 | no |
| DEV-373 Type chart lit rule | type chart | wave 1 | no |
| DEV-357 Team builder width wrapper | Team builder | wave 1 | no |
| DEV-391 Drop the Regulation default | migration | next free slot | yes (`apps/api/drizzle`) |
| DEV-395 Glossary: data bump etc. | `CONTEXT.md` | next free slot | no |
| DEV-386 Device copy freshness rule | web lib | next free slot | no |
| DEV-372 Scroll chart to picked column | type chart | DEV-373 | no |
| DEV-354 Move power and accuracy rule | moves | DEV-303 | maybe (ADR 17) |
| DEV-304 Editor layout Display option | Team builder | DEV-357 | no |
| DEV-305 Types layout Display option | type chart | DEV-373, DEV-372 | no |
| DEV-306 Details style Display option | tooltips | DEV-303 (blocked by) | no |

## Tracker

| Issue | State | PR | Notes |
| -- | -- | -- | -- |
| DEV-303 | merged 2026-11-30 | #647 | `jobanmendpara/myvgc@54f16c4`; Short cards on learnset moves, Mega Stone and the build editor. Follow-ups DEV-409 to DEV-412. It fixed `pnpm screenshots` dropping the phone ⓘ (touch emulation lost in full-page shots) |
| DEV-391 | merged 2026-12-01 | #657 | `jobanmendpara/myvgc@1ca2b4d`; migration 0018 is one `DROP DEFAULT`. Waited about a day on `approved`. No follow-ups |
| DEV-373 | merged 2026-11-30 | #643 | `jobanmendpara/myvgc@a9aa0bf`; no follow-ups. Renamed the Pokémon tab's picked-types key, so an open tab loses that filter once |
| DEV-357 | merged 2026-11-30 | #644 | `jobanmendpara/myvgc@1f9db5f`; `TeamBuilderPage.vue` holds the width rule. Follow-up DEV-407. Its fresh worktree had no `node_modules`; from then on briefs say to run `pnpm install --frozen-lockfile` first |
| DEV-304 | merged 2026-11-30 | #648 | `jobanmendpara/myvgc@a6824ad`; Editor layout (Whole form, Slot rail, Slot strip) on wide screens. Follow-ups DEV-413 to DEV-415, plus a note on DEV-355. Shots taken with a one-off Playwright script, since `pnpm screenshots` saves both widths or neither |
| DEV-386 | merged 2026-11-30 | #658 | `jobanmendpara/myvgc@301cb8a`; rule in `apps/web/app/lib/device-copy.ts`. Follow-up DEV-416 |
| DEV-354 | merged 2026-11-30 | #665 | `jobanmendpara/myvgc@99d685b`; `movePowerAccuracy` in `packages/core/src/move-power-accuracy.ts`. Follow-ups DEV-421, DEV-422 |
| DEV-395 | merged 2026-11-30 | #668 | `jobanmendpara/myvgc@96d02cb`; glossary entries plus wiki pages using them, no risky paths. Follow-up DEV-423 |
| DEV-372 | merged 2026-11-30 | #646 | `jobanmendpara/myvgc@f1aa385`; scroll logic in `apps/web/app/lib/scroll-to-reveal.ts`. Follow-up DEV-408 |
| DEV-305 | merged 2026-11-30 | #659 | `jobanmendpara/myvgc@fa45df3`; rebased over DEV-303 and DEV-304 (CONTEXT.md, DisplayOptionsButton.vue, preview.md). Follow-ups DEV-417 to DEV-420 |
| DEV-306 | merged 2026-11-30 | #669 | `jobanmendpara/myvgc@cc4ed8d`; rebased onto DEV-354. Follow-ups DEV-424 to DEV-426, plus `--details-style` added to DEV-413 |

## Follow-ups filed

- DEV-407 (Chore, Backlog): a check that every page holding a `TeamBuilder` wraps it in `TeamBuilderPage`. Proposed by DEV-357.
- DEV-408 (Chore, Backlog): smoke-test the type chart scrolling to the picked types at 375 px. Proposed by DEV-372.
- DEV-409 (Improvement, Backlog): `pnpm screenshots --hover` and one-width steps. Proposed by DEV-303.
- DEV-410 (Decision, Backlog): should the Pokédex browse lists show Short cards? Proposed by DEV-303.
- DEV-411 (Improvement, Backlog): shrink the picker details pane on a phone. Proposed by DEV-303.
- DEV-412 (Chore, Backlog): check Short cards in the dark theme. Proposed by DEV-303.
- DEV-413 (Chore, Backlog): `pnpm screenshots --editor-layout`. Proposed by DEV-304.
- DEV-414 (Improvement, Backlog): hold the Slot strip's editor to 28 rem from 1024 to 1279 px. Proposed by DEV-304.
- DEV-415 (Decision, Backlog): should the Slot rail and Slot strip reorder and remove Pokémon? Proposed by DEV-304.
- Comment on DEV-355 (existing): cover the Slot strip's offset when replacing the 9 rem.
- DEV-416 (Chore, Backlog, low): unit-test the device copy freshness rule. Proposed by DEV-386.
- DEV-417 (Improvement, Backlog): Calculator keeps the whole chart open after a reload. Proposed by DEV-305. (Superseded 2026-12-07: merged on 2026-12-05 in PR #778, `jobanmendpara/myvgc@fbb69a2`, see below.)
- DEV-418 (Chore, Backlog): the smoke test's offline steps fail against `pnpm preview`. Proposed by DEV-305; DEV-303 hit it too.
- DEV-419 (Chore, Backlog): build `pnpm preview`'s screenshot hint from `PAGE_SETTINGS`. Proposed by DEV-305. (Superseded 2026-12-07: merged on 2026-12-03 in `jobanmendpara/myvgc@afebfee`, see [preview](preview.md).)
- DEV-420 (Feature, Backlog): link type entries from Type icons. Proposed by DEV-305. (Superseded 2026-12-14: merged on 2026-12-11 as #664, PR #868, `jobanmendpara/myvgc@e202e8d`; the issue and PR titles match.)
- DEV-421 (Improvement, Backlog): power and accuracy in the Two columns Move layout. Proposed by DEV-354. (Superseded 2026-12-07: merged on 2026-12-05 in PR #775, `jobanmendpara/myvgc@d189286`, see below.)
- DEV-422 (Refactor, Backlog, low): Display options sample moves from `movePowerAccuracy`. Proposed by DEV-354.
- DEV-423 (Chore, Backlog): define "names list" and "device copy" in the glossary. Proposed by DEV-395.
- DEV-424 (Improvement, Backlog): Full card picker falls back to the bottom pane in a narrow window. Proposed by DEV-306.
- DEV-425 (Decision, Backlog): should the Pokédex entry beside the build editor follow Teams' Details style? Proposed by DEV-306.
- DEV-426 (Improvement, Backlog): screen-reader audit of the ⓘ in picker options. Proposed by DEV-306.
- Comment on DEV-413 (filed this round): add `--details-style` too.

(Added 2026-12-07: by `jobanmendpara/myvgc@d189286`, DEV-417 (PR #778), DEV-419 and DEV-421 (PR #775) from this list had merged. DEV-409 and DEV-413 merged on 2026-12-03, see the [screenshots round](screenshots-round-2026-12-03.md).)

## Decisions asked of the maintainer

None yet. (Superseded 2026-12-01, see "Outcome" below: no decision was asked during the round, and the product questions came up as Decision follow-ups instead.)

Related: [parallel agents](parallel-agents.md), [shipping flow](shipping-flow.md), [preview](preview.md), [Move to GitHub Issues](move-to-github-issues.md).

## Lessons (as of 2026-11-30, about 21:35 CST)

- Status files plus a Monitor worked: every state change reached the chief-of-staff within seconds, and the tab captures found no stuck sessions. The Monitor expires every 30 minutes and must be re-armed; changes during the gap would be missed, so check the files on re-arm. (Added 2026-12-14: that was a Monitor on the sessions' own status files. For waiting on a PR's checks, CLAUDE.md's "Wait in the foreground" is the rule as of 2026-12-14, see [shipping flow](shipping-flow.md), "Waiting longer than 180 seconds".)
- Three sessions (DEV-303, DEV-305, DEV-306) each used a `python3 -` heredoc once despite the standing rule, without harm. DEV-305 and DEV-354 had compound `git` commands refused by the worktree guard.
- Three of the round's UI sessions (DEV-303, DEV-304, DEV-306) wrote one-off Playwright scripts because `pnpm screenshots` can't hover, take a step at one width, or set the new Display options. Filed as DEV-409, DEV-413 and DEV-419.
- Fresh worktrees have no `node_modules` or `.nuxt`; briefs from DEV-304 on say to run `pnpm install --frozen-lockfile` first.
- Starting tabs with Node 24 first on `PATH` worked: no session reported Node 23.

## Outcome

- On 2026-12-01 DEV-391 merged as PR #657 after its `approved` wait, so all eleven Todo issues merged and closed. No session paused for a decision; the product questions came up as follow-ups instead (DEV-410, DEV-415, DEV-425, and DEV-420 needs confirming before it's built). (Superseded in part 2026-12-14: DEV-420 was built as #664 in PR #868, see the follow-ups list above.)
- The follow-ups were DEV-407 to DEV-426 (20 issues, all Backlog), plus comments on DEV-355 and DEV-413.
- As in the [Pokédex round](pokedex-round-2026-11-29.md) and the [Balance patches round](balance-patches-round-2026-11-30.md), the one risky PR's label wait (about a day) took longer than every build in the round together.
