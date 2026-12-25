# Chief-of-staff round, 2026-12-12

Five tickets, #716, #632, #721, #639 and #200, taken through the assembly-line skill on 2026-12-12 by background subagents, plus #855, pulled in because #639 depended on it. This page records how the round went. The decisions themselves are in the ADRs and the issues; this page cites them and does not copy them (see [conventions](conventions.md)).

## What ran (2026-12-12)

Each ticket got its own background subagent and its own PR. The chief-of-staff checked the PR states with `gh` on 2026-12-13.

| Issue | PR | State on 2026-12-13 | Merge commit |
| -- | -- | -- | -- |
| #721 | #869 | merged | `jobanmendpara/myvgc@53e45d1` |
| #632 | #870 | merged | `jobanmendpara/myvgc@9d01762` |
| #200 | #871 | merged | `jobanmendpara/myvgc@9b49fa5` |
| #716 | #872 | merged | `jobanmendpara/myvgc@027dc14` |
| #855 | #873 | merged | `jobanmendpara/myvgc@572f4c1` |
| #639 | #874 | open, auto-merge queued; `risky-change-gate` failing, waiting on the maintainer's `approved` label | none yet |

#855 was not in the plan. #639 needed the version that #855 shows, so #855 was started first and #639 built on it.

## The maintainer's decisions

- **#721** (PR #869): ADR 38's wording option (a), and `CONTEXT.md` trimmed to point at the ADR instead of repeating it.
- **#632** (PR #870): only HTTP 429 is retried; `Retry-After` defaults to 60 seconds and is capped at 120; `deploy.yml` is left alone.
- **#200** (PR #871): `scripts/run-tests.sh` runs only the affected packages' tests while building, and the full suite once at the end. The builder did not use `pnpm --filter "...[origin/main]"`, because pnpm finds the main checkout's `.git` from a nested worktree and compares against the wrong place (subagent report). See [follow-ups](#follow-up-issues). As merged, the script is at `jobanmendpara/myvgc@9b49fa5` (the merge commit of PR #871); it is the delivery of DEV-144 (see [parallel agents](parallel-agents.md) and [flaky tests](flaky-tests.md)).
- **#716** (PR #872): a `pg_advisory_xact_lock` serialises calendar edits. The plan-critic showed the ticket's scope was too narrow, so the lock covers all five calendar writes, not only the overlap checks. PGlite, which the API tests run against (ADR 13), cannot prove the lock holds under two real connections; the maintainer accepted that gap.
- **#855** (PR #873): an untagged build reports `null` for its version, not "dev". `version` is part of the public `/api/health`. Of the three layouts, variant B (under the Settings section menu) was chosen through the small UI gate. ADR 43 was edited in place.
- **#639** (PR #874): the ticket was reduced to a Deploy step. The secret stays out of the check step: the step sees only a `COOLIFY_TOKEN_SET` boolean.

## Lessons (observations, 2026-12-12)

1. The fix-review agent for #716 returned INCOMPLETE while its inner fixer was still running, and had to be resumed.
2. Builders and fixers often graded their own diff instead of running the two review sub-agents (Standards and Spec). The chief-of-staff ran `code-review` on each branch itself.
3. Every agent in a nested worktree hit the `apps/web` typecheck guard and used the `vue-tsc` fallback.
4. The #855 intake agent left the main checkout on a detached HEAD. The chief-of-staff restored it.
5. The #639 Standards review caught a script committed as mode 100644 (not executable). Unit tests could not catch it, because they ran `bash script`; a real deploy would have failed every time.
6. The plan-critic found #855 over-scoped (ADR 43 and much of the work were already merged) and #716 wider than its ticket (five writes).
7. The plan-critic caught stale Linear references in #632, #200 and #639 (see [Move to GitHub Issues](move-to-github-issues.md)).

## Follow-up issues

As of 2026-12-13 none of these had been filed: the newest issue was #867 (created 2026-12-11), and the issue for this page is #876. They are named here so the chief-of-staff can file them and link them in a later dated line.

- `pnpm preview` should pass `MYVGC_RELEASE_VERSION` through, so the version shows in a preview.
- Typecheck in a nested worktree (lesson 3, and the `pnpm --filter` finding under #200).
- The fix-review skill should wait for its fixer (lesson 1).
- Subagents should leave the main checkout as they found it (lesson 4).

Superseded 2026-12-13: the four follow-ups above were filed afterwards, on 2026-12-13: #875 (pass the Release version through `pnpm preview`), #877 (make `pnpm typecheck` work in worktrees nested inside the main checkout), #878 (make fix-review wait for its fixer and say when it skipped the re-review) and #879 (leave the main checkout as found; never switch its branch to read another ref). The claim that none had been filed was true when written. Merge commits in the table were checked against `gh pr view` on 2026-12-13 (#869 merged as `jobanmendpara/myvgc@53e45d1`).

## Still open (as of 2026-12-13)

- The hosted version check (#639, PR #874) is untested live until #635 sets `MYVGC_URL` and the Coolify variables.
- The out-of-order CI tag race noted in #855's Spec review: if an older push's CI finishes after a newer one's, the older commit gets the higher tag.
- PR #874 waits for the maintainer's `approved` label.


## Still open (as of 2026-12-14)

Checked with `gh` on 2026-12-14. This adds to the 2026-12-13 list above and does not replace it.

- PR #874 (the hosted version check) merged on the evening of 2026-12-14 (CST) as `jobanmendpara/myvgc@cb484cd`, after the `approved` label, and #639 closed with it (checked with `gh`).
- #635 (Coolify hosting) is still open, so the hosted version check is untested live until it sets `MYVGC_URL` and the Coolify variables.
- #875, #877, #878 and #879 are all open. #877 is also noted in [parallel agents](parallel-agents.md).
- The out-of-order CI tag race has no issue cited on this page as of 2026-12-14, so it stays open here.

## Still open (as of 2026-12-21)

Checked with `gh` and `git log` on `origin/main` (`jobanmendpara/myvgc@14303cc`) on 2026-12-21. This adds to the lists above and does not replace them.

- (Superseded 2026-12-21: the 2026-12-14 line "#875, #877, #878 and #879 are all open" no longer holds, see here.) All four closed as completed on 2026-12-16, each by a merged PR: #878 by PR #887 (`jobanmendpara/myvgc@a668681`), #879 by PR #888 (`jobanmendpara/myvgc@5d05efb`), #877 by PR #889 (`jobanmendpara/myvgc@56d6fc6`) and #875 by PR #890 (`jobanmendpara/myvgc@b4a46fb`).
- (Superseded 2026-12-21: the 2026-12-14 line "#635 (Coolify hosting) is still open" no longer holds, see here.) #635 closed as Not planned on 2026-12-18, so the hosted version check (#639) has no #635 to wait for; whether it was ever run live is not visible in git history.
- Tracking moved to Orbit on 2026-12-16 (ADR 48, see [Move to Orbit](move-to-orbit.md)), so the out-of-order CI tag race, if still wanted, needs an Orbit task, cited as `MYVGC-N`.

Related: [shipping flow](shipping-flow.md), [parallel agents](parallel-agents.md), [preview](preview.md), [flaky tests](flaky-tests.md), [Move to GitHub Issues](move-to-github-issues.md).
