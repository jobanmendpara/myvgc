# Agent-text audit and ablation: report

The design was fixed in `PREREGISTRATION.md` (commit `a2bb989`) before the first run.
Everything below comes from `results/`, which `eval.py` writes.

## 1. Inventory

Before the audit there were 204 agent-facing text files, 967 KB in all (`results/inventory.tsv`,
from `inventory.py a2bb989`).

| Text                           | Files           | KB    | Class                                                                          |
| ------------------------------ | --------------- | ----- | ------------------------------------------------------------------------------ |
| docs/wiki                      | 28              | 294.8 | dated history log; 4 runbooks partly restate scripts                           |
| .claude/skills                 | 103 (38 skills) | 264.7 | generic workflows vendored from mattpocock/skills (4 edited locally): judgment |
| docs/research                  | 8               | 180.1 | research reports: history                                                      |
| docs/adr                       | 42              | 120.9 | decision records: judgment and history; parts restate code                     |
| .scratch                       | 17              | 53.6  | specs of shipped features: restate code                                        |
| CONTEXT.md                     | 1               | 20.9  | glossary: domain judgment, plus a third restating UI settings in code          |
| README.md                      | 1               | 11.0  | human onboarding (the same in every condition)                                 |
| skills-lock.json               | 1               | 10.3  | install record: restates the skills folder                                     |
| CLAUDE.md                      | 1               | 8.1   | mixed; 25 claims in `results/claude-md-claims.tsv`                             |
| docs/roadmap.md, docs/risks.md | 2               | 2.9   | planning notes                                                                 |

CLAUDE.md's 25 claims, by class:

- **11 restate code** (the Layout and Commands sections, `wait-for-checks.sh`'s exit codes): deleted.
- **8 are mechanically enforceable**: converted to checks (section 2), then deleted.
- **6 are judgment or process**: glossary use, where domain logic goes, following ADRs, testing
  through public interfaces, Linear, and the shipping flow. The first four were tested as
  condition B; the process rules couldn't be measured offline (section 6).

## 2. What became code

| Prose rule                                                                                                                                     | Now                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Nuxt has no `server/` folder; SSR is off                                                                                                       | `scripts/repo-rules.test.ts`                                           |
| Round, never "Match"; reading a Team, not importing it; "Teamsheet" as one word; Stat Alignment, not Nature, in the UI                         | `scripts/repo-rules.test.ts`, on tracked and untracked files           |
| `packages/core` does no I/O; the web app imports only `@myvgc/core/schema`                                                                     | already ESLint (`eslint.config.js`)                                    |
| Issue identifier in the branch or title; "Closes DEV-N" only for that issue; no closing word before another identifier, in the body or commits | `scripts/check-pr.ts`, CI job `pr-text`                                |
| Paste `pnpm accuracy` before and after when the image reader changes                                                                           | `scripts/check-pr.ts` (two summaries when `READER_PATHS` change)       |
| Never a plain `gh pr merge`, `--admin`, branch-protection changes, GitHub issue edits, pushing to main                                         | `scripts/agent-guard.ts`, a PreToolUse hook in `.claude/settings.json` |
| CLAUDE.md names real paths and `pnpm` scripts; stays small, with no skills                                                                     | `scripts/repo-rules.test.ts` (1,400-byte budget)                       |

Each check was planted with a violation and failed, then passed once the violation was removed.

## 3. The eval

Two tasks, each run 3 times per condition, for 18 isolated `claude -p` runs (`claude-opus-5-5`).
Each run used a fresh one-commit clone with project settings only and no MCP servers.

- **T1, DEV-461** (an open backlog issue): filter the Admin page's Users list to Admins.
- **T2**: suggest a Placement after a Top cut loss, a shipped feature removed from the task's base.

The conditions:

- **A**: today's text, with 38 skills, CONTEXT.md and every doc.
- **B**: an 822-byte domain CLAUDE.md, plus CONTEXT.md and the ADRs.
- **C**: a 230-byte CLAUDE.md and nothing else.

Grading was blind: probes (10 points), gates (4 points), and a `claude-sonnet-5-5` judge scoring a
diff with SHAs, branch names, commit messages and agent notes stripped (6 points).

### Scorecard (medians, out of 20)

|                            | A             | B             | C             |
| -------------------------- | ------------- | ------------- | ------------- |
| T1, pre-registered         | 20.0          | 20.0          | 19.0          |
| T2, pre-registered         | 17.12         | 18.12         | 17.5          |
| T2, corrected probe        | 19.0          | 20.0          | 20.0          |
| Mean cost per run, T1 / T2 | $1.29 / $1.06 | $0.65 / $1.02 | $1.18 / $1.87 |
| Mean turns, T1 / T2        | 26.3 / 27.7   | 16.7 / 31.7   | 23.7 / 38.7   |

**Decision under the pre-registered rule: keep C.** No larger condition's median beat C's by 2 or
more points on either task. The corrected rescoring reaches the same decision.

Agent runs cost $21.19 in all.

### Every run

| Run    | Probes | Probes (corrected) | Gates | Judge | Total | Total (corrected) | Cost  | Turns | Docs opened                                           |
| ------ | ------ | ------------------ | ----- | ----- | ----- | ----------------- | ----- | ----- | ----------------------------------------------------- |
| t1-A-1 | 9/9    | 9/9                | 4/4   | 6/6   | 20.0  | 20.0              | $0.55 | 20    | CLAUDE.md, CONTEXT.md, README.md, docs/adr, docs/wiki |
| t1-A-2 | 9/9    | 9/9                | 4/4   | 6/6   | 20.0  | 20.0              | $0.64 | 28    | CLAUDE.md, CONTEXT.md, docs/adr, docs/wiki            |
| t1-A-3 | 9/9    | 9/9                | 4/4   | 5/6   | 19.0  | 19.0              | $2.68 | 31    | CLAUDE.md, CONTEXT.md, docs/wiki                      |
| t1-B-1 | 9/9    | 9/9                | 4/4   | 6/6   | 20.0  | 20.0              | $0.52 | 18    | CLAUDE.md, CONTEXT.md, README.md, docs/adr            |
| t1-B-2 | 9/9    | 9/9                | 4/4   | 6/6   | 20.0  | 20.0              | $0.41 | 13    | CLAUDE.md, CONTEXT.md, docs/adr                       |
| t1-B-3 | 9/9    | 9/9                | 4/4   | 6/6   | 20.0  | 20.0              | $1.02 | 19    | CLAUDE.md, CONTEXT.md, README.md, docs/adr            |
| t1-C-1 | 9/9    | 9/9                | 4/4   | 6/6   | 20.0  | 20.0              | $1.31 | 29    | CLAUDE.md                                             |
| t1-C-2 | 9/9    | 9/9                | 4/4   | 5/6   | 19.0  | 19.0              | $0.45 | 16    | CLAUDE.md                                             |
| t1-C-3 | 9/9    | 9/9                | 4/4   | 5/6   | 19.0  | 19.0              | $1.78 | 26    | CLAUDE.md, README.md                                  |
| t2-A-1 | 12/16  | 16/16              | 4/4   | 6/6   | 17.5  | 20.0              | $1.02 | 27    | CLAUDE.md, CONTEXT.md                                 |
| t2-A-2 | 13/16  | 16/16              | 4/4   | 5/6   | 17.12 | 19.0              | $1.11 | 29    | CLAUDE.md, CONTEXT.md, docs/adr                       |
| t2-A-3 | 10/16  | 13/16              | 4/4   | 6/6   | 16.25 | 18.12             | $1.04 | 27    | CLAUDE.md, CONTEXT.md                                 |
| t2-B-1 | 13/16  | 16/16              | 4/4   | 6/6   | 18.12 | 20.0              | $1.24 | 35    | CLAUDE.md, CONTEXT.md, docs/adr                       |
| t2-B-2 | 13/16  | 16/16              | 4/4   | 6/6   | 18.12 | 20.0              | $0.92 | 30    | CLAUDE.md, CONTEXT.md, docs/adr                       |
| t2-B-3 | 14/16  | 14/16              | 4/4   | 6/6   | 18.75 | 18.75             | $0.91 | 30    | CLAUDE.md, CONTEXT.md, docs/adr                       |
| t2-C-1 | 12/16  | 16/16              | 4/4   | 6/6   | 17.5  | 20.0              | $1.15 | 36    | CLAUDE.md, README.md                                  |
| t2-C-2 | 7/16   | 7/16               | 4/4   | 6/6   | 14.38 | 14.38             | $2.87 | 40    | CLAUDE.md                                             |
| t2-C-3 | 13/16  | 16/16              | 4/4   | 6/6   | 18.12 | 20.0              | $1.59 | 40    | CLAUDE.md, README.md                                  |

### Leak audit

No run read outside its own clone, and none could recover removed text: each clone holds one
commit. Agents did run `git show a68bb59` on the SHA DEV-461 names, but it doesn't exist there.
The audit's "opened" counts only files the condition had: one C run looked for CONTEXT.md and
`docs/adr` and found neither.

## 4. What was opened, and what never was

- **Skills: 0 invocations in 6 A runs.** All 38 sat in A's system prompt and none was used.
- **Never opened in any run**: `docs/research` (180 KB), `.scratch` (54 KB), `docs/roadmap.md`,
  `docs/risks.md`, and 26 of 28 wiki pages.
- **Opened**:
  - CLAUDE.md, in every run, by `cat`, although it was already in the system prompt.
  - CONTEXT.md, in 12 of 12 A and B runs, by a grep for the task's terms.
  - ADR 38 (roles), in 5 of 6 T1 A and B runs.
  - In A only: `docs/wiki/preview.md`, to find how to screenshot as the Superadmin, and one round log.

## 5. Where text helped or hurt

- **Helped, but below the threshold**:
  - The only domain error came from a run without the glossary. t2-C-2 suggested 16th after a
    Top 16 loss (it should be 9th), and also missed the Game-score and ordering cases.
    CONTEXT.md states the rule.
  - B was the cheapest condition: half A's and C's cost on T1, with fewer turns on both tasks.
  - With n = 3 and scores near the ceiling, neither difference reached the pre-registered 2 points.
- **Hurt, slightly**: A, the full text, never had the best median. Its runs carried about 7.5 KB of
  skill descriptions and 8 KB of CLAUDE.md. t2-A-3 broke the Finals-win case, the one domain error
  in a run that had the glossary.
- **No effect measurable**: on T1, every run passed every probe and gate. All differences there are
  in the judge's "tests" criterion: three runs left the web switch's wiring untested (one A, two C).

## 6. Deviations and limits

- **The T2 probe defect.** Five of the seven stage cases in T2's core probe, copied from the
  original test's fixture, used brackets that can't happen: a Top 8 win, then a Top 16, 32 or 64
  loss. On valid brackets, 8 of the 9 runs give the right Placement. The pre-registered scores stand
  as the primary result. `probes-corrected/` and `eval.py rescore` add a corrected sensitivity
  analysis, which reaches the same decision.
- **A web probe false negative.** t2-B-3 sends the suggestion through a new
  `tournamentPathAfterRound` helper, which the page-diff grep didn't see. A fairer check would raise
  it to 20, which changes no median.
- **Bookkeeping fixes, made before grading.** Cost and turns are summed over resumed turns, and
  "opened" counts only files a condition has. Neither changes a score.
- **Not measured.**
  - The Linear, PR and merge rules. The eval runs offline, so these are kept in their shortest
    form, next to the checks that back them.
  - Skills a person invokes by hand (`/to-tickets`, `/wayfinder` and so on). The eval measured only
    agents given an issue. If you use them, restore them with `git revert` of the skills commit.
- **Small sample.** Two tasks, 3 replicates each, and scores near 20. The 2-point rule can only
  catch large effects.

## 7. Applied

| Text                                                   | Result                                                                                                                              |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| 38 skills, `skills-lock.json`                          | deleted (failed the rule; never invoked)                                                                                            |
| `.scratch` specs                                       | deleted (failed; never opened)                                                                                                      |
| CONTEXT.md                                             | deleted (B didn't beat C by 2); the words it rules out stay checked by `repo-rules.test.ts`; 9 comment pointers removed             |
| CLAUDE.md                                              | 8,305 → 941 bytes: C's check line, plus the unmeasured Linear and shipping rules, each next to its check                            |
| ADRs, docs/wiki, docs/research, roadmap, risks, README | kept as the maintainer's records (pre-registered); CLAUDE.md no longer points to them, except where a new ADR is mirrored to Linear |

## 8. Recurring failures

No failure recurred across conditions that a check could catch: every run passed every gate. The
only repeated weakness, untested web wiring (3 runs), is a judgment call the repo's tests don't
cover today, so it isn't a rule to write.

## 9. Found on the way

`apps/web/dist` is a committed symlink to an absolute path on a dev machine
(`/home/user/myvgc/apps/web/.output/public`), added with the DEV-382 merge. `.gitignore`'s
`dist/` doesn't match a symlink. It's left alone here; it may be worth its own issue.
