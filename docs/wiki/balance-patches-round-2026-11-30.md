# Balance patches round, 2026-11-30

Nine issues started at once on 2026-11-30, the build tickets of the map [DEV-363](https://linear.app/mendpara/issue/DEV-363) (Balance patches reach MyVGC automatically), sliced in DEV-370.

## How they ran

- On 2026-11-30 the maintainer asked for DEV-374 to DEV-382 in new tabs, monitored with periodic updates. The chief-of-staff opened nine Rex tabs in its own session (`chief-of-staff-dev-374-382`), each running `claude -w dev-<n> -n DEV-<n> --model opus --permission-mode auto` with a brief (scratchpad `briefs/dev-<n>.md`, not kept). Nine at once is the most so far; five on 2026-11-15 was the previous high (see [parallel agents](parallel-agents.md)).
- Blocked issues were started early, per the 2026-11-23 rule in [shipping flow](shipping-flow.md): build now, open the PR after the blocker's PR merges, then rebase.
- A check-in cron (every 20 minutes, session-only) captured each tab and the PR list.

| Issue | Blocked by | Risky (`approved`) | PR body |
| -- | -- | -- | -- |
| DEV-374 description rewrite, guard and unknown-mod tests | none | no | Closes |
| DEV-375 Balance corrections table | DEV-374 | no | Closes |
| DEV-376 data version for device copies | none (hash shared with DEV-375) | only if ADR 17 changes | Closes |
| DEV-377 Renovate config, ADR 34 | DEV-374, DEV-371 | yes (`docs/adr/`) | Part of |
| DEV-378 Auto-release | DEV-377 | yes (`.github/`) | Closes |
| DEV-379 Linear Bug reporter | DEV-378 | yes (`.github/`) | Part of |
| DEV-380 Coolify deploy, ADR 35 | DEV-378, DEV-379 | yes | Part of |
| DEV-381 README auto-update | none | no | Closes |
| DEV-382 Regulation checklist wiki page | none | no | Closes |

- ADR numbers were assigned in the briefs to avoid a collision: 33 stays reserved for DEV-333 (Track work in GitHub Issues, not written as of 2026-11-30), 34 for DEV-377, 35 for DEV-380.
- DEV-371 (the 0.11.0 bump) blocks DEV-377 but wasn't in the maintainer's list. DEV-377's brief says to warn in its PR that the Renovate App must not be installed before DEV-371 merges. (Superseded 2026-12-04: ADR 41 and DEV-481 replaced Renovate with the scheduled "Data bump" workflow `data-bump.yml`, which opens the bump through MyVGC's own GitHub App (`jobanmendpara/myvgc@32a36ae`; ADR 34 now says so), so no Renovate App is installed for the data and the 0.11.0 bump is moot; see [patch day](patch-day.md).)
- Lesson applied from the [Pokédex round](pokedex-round-2026-11-29.md): the maintainer was told at the start which PRs need `approved`.

## Outcomes

- On 2026-11-30, about 25 minutes in, three PRs had merged: DEV-382 as PR #608 (14:09 UTC), DEV-374 as #609 (14:10 UTC) and DEV-381 as #611 (14:13 UTC).
- DEV-376's PR #610 amended ADR 17, so it waited on `approved` from 14:12 UTC, with `check` and `smoke` green.
- DEV-375's PR #613 added `docs/adr/0033-balance-corrections-over-showdowns-data.md`, taking the number its brief hadn't named but that was reserved for DEV-333. The brief listed 34 and 35 only in other sessions' briefs, so DEV-375 never saw the reservation. At about 14:20 UTC the chief-of-staff asked it to renumber to ADR 36. Lesson: when ADR numbers are reserved, put the whole reservation list in every brief, not only in the briefs of the sessions expected to write one.
- The maintainer added `approved` to both, and DEV-376 merged as #610 at 14:18 UTC and DEV-377 as #612 at 14:19 UTC. DEV-378 then opened #624, which was waiting on `approved` by 14:47 UTC.
- DEV-375 renumbered its ADR to 36. It rebased while #610 was still open, so it left the Balance corrections out of DEV-376's data version hash, and #610 had said DEV-375 would add them: the "whichever merges second wires it in" split in the briefs fell through the gap between a rebase and a merge. At about 14:48 UTC the chief-of-staff asked DEV-375 to rebase again and wire it in. Lesson: give a shared piece of work to one named session, not to whichever merges second.
- By 14:47 local (about 15:07 UTC) DEV-375 had pushed the hash with two tests and a line in ADR 36's Consequences; #613 and #624 both had `check` and `smoke` green and waited on `approved`.
- DEV-375 merged as #613 at 15:06:21 UTC and DEV-378 as #624 at 15:06:34 UTC, both after `approved`. DEV-379 opened #630; the DEV-379 session messaged DEV-380's directly and took over adding Deploy to the reporter, which the brief had given to DEV-380.
- On 2026-11-30 the 5-hour usage limit stopped the chief-of-staff and the DEV-379 and DEV-380 sessions until 11:30 CST (17:30 UTC); Claude Code resumed them by itself, and queued check-ins ran as one. At 17:31 UTC #630 had `check` and `smoke` green and waited on `approved`.
- DEV-379 merged as #630 at 18:23 UTC, about 50 minutes after its checks passed. DEV-380 then rebased and opened #633, which had `check` and `smoke` green and waited on `approved` by 18:36 UTC. Its session proposed, unfiled, a test that fails on a migration that drops or renames without naming the release that stopped using the old shape: migration 0016's enum-value rename already breaks ADR 35.
- DEV-380 merged as #633 at 20:15 UTC, after waiting on `approved` for about 1 hour 40 minutes. That ended the round's code: all nine PRs merged on 2026-11-30, in about 6 hours 20 minutes from the tabs opening. The builds took about 4 hours of that; the rest was the label waits for #630 and #633.

| Issue | PR | Merged (UTC) | Merge commit | Linear after merge |
| -- | -- | -- | -- | -- |
| DEV-382 | #608 | 14:09 | `jobanmendpara/myvgc@baeb7e9` | Done |
| DEV-374 | #609 | 14:10 | `jobanmendpara/myvgc@f438333` | Done |
| DEV-381 | #611 | 14:13 | `jobanmendpara/myvgc@06e9671` | Done |
| DEV-376 | #610 | 14:18 | `jobanmendpara/myvgc@5129086` | Done |
| DEV-377 | #612 | 14:19 | `jobanmendpara/myvgc@b008ebb` | In Progress (Renovate App, after DEV-371) |
| DEV-375 | #613 | 15:06 | `jobanmendpara/myvgc@9fcb6a8` | Done |
| DEV-378 | #624 | 15:06 | `jobanmendpara/myvgc@a51c8c1` | Done |
| DEV-379 | #630 | 18:23 | `jobanmendpara/myvgc@44b9efc` | In Progress (API key and test run) |
| DEV-380 | #633 | 20:15 | `jobanmendpara/myvgc@47592a9` | In Progress (Coolify) |

- "Closes" and "Part of" worked as briefed: the six finished issues closed on merge, and the three with maintainer steps stayed In Progress. (Superseded in part 2026-12-10: the reporter DEV-379 built opens a GitHub Issue, not a Linear Bug, since the move to GitHub Issues (DEV-332, ADR 33), see [Move to GitHub Issues](move-to-github-issues.md); the "Linear after merge" column is the state on 2026-11-30.)
- Six of the nine PRs needed `approved` in the end: the four expected, plus DEV-376 (ADR 17) and DEV-375 (ADR 36). The early start for blocked issues worked again: DEV-378, DEV-379 and DEV-380 were built while they waited, and each opened its PR within minutes of its blocker merging.
- DEV-371 (the 0.11.0 bump) was still Backlog when the round ended. It must merge before the Renovate App is installed. (Superseded 2026-12-04: see the Renovate line above; the data is extracted from Showdown, ADR 41.)
- DEV-376 and DEV-381 reported that their tabs' shells ran Node 23 and prefixed the Node 24 path, as Claude Code's memory note on `~/node_modules` says. The suspected cause, not confirmed: tabs started with `rex window new` inherit the Rex server's `PATH`, not a fresh login shell's.

## Lessons

- On 2026-11-30 the four chained PRs needed `approved`, and (DEV-377 → 378 → 379 → 380) each label released the next build's PR. The waits for #630 and #633 alone were about 2.5 hours, longer than any build. Telling the maintainer at the start (the Pokédex round's lesson) didn't shorten them; a chain of risky PRs could instead be merged as one PR, or the maintainer could plan to be at hand for the labels.
- Put every reserved number (ADRs, migrations) in every brief, and give shared work to one named session (see Outcomes).
- Nine sessions at once hit the 5-hour usage limit at about 4 hours in; Claude Code resumed each session on its own at the reset.

Related: [parallel agents](parallel-agents.md), [shipping flow](shipping-flow.md), [patch day](patch-day.md), [adding a Regulation](adding-a-regulation.md), [Move to GitHub Issues](move-to-github-issues.md).
