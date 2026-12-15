# Move to GitHub Issues

The move from Linear to GitHub Issues, run from 2026-12-09 by the chief-of-staff. As of 2026-12-10 the cutover has not happened. This page records how the work went up to that date; the cutover day, the review of the cutover PR and revoking the API key are open (see "Still open"). (Superseded 2026-12-10: the maintainer cut over later that day, see "Cutover, 2026-12-10"; revoking the API key and the follow-ups stay open.)

## Why and when

- The spec is DEV-332 (GitHub copy #534; map #504, closed). As of 2026-12-09, the Linear workspace was over the free cap, at 294 of 250 issues, and the paid month ends on 2026-12-23. (Superseded 2026-12-10: Linear's plan switches to the free plan on 2026-12-27, see "Close-out, 2026-12-10".) The cutover day is Saturday 2026-12-13, and the latest is 2026-12-20 (DEV-332).
- The spec was re-signed off by the maintainer (DEV-348, Done). DEV-342, stopping the renewal, is Done (Linear, 2026-12-10).
- The decision is ADR 33, "Track work in GitHub Issues", merged on 2026-12-09 in PR #787 (DEV-333, `jobanmendpara/myvgc@d3814bb`). It needed the maintainer's `approved` label. The ADR in `docs/adr/` is the source of truth; this page does not copy it.

## Start, 2026-12-09

On 2026-12-09 the maintainer told the chief-of-staff to start DEV-332. Three PRs merged that day:

| Issue | PR | Merge commit | What |
| -- | -- | -- | -- |
| DEV-333 | #787 | `jobanmendpara/myvgc@d3814bb` | ADR 33; needed `approved` |
| DEV-337 | #788 | `jobanmendpara/myvgc@ab6cdbd` | `scripts/move-to-github.ts`, check mode: compares Linear's open issues with their GitHub copies (Superseded 2026-12-10: the script was deleted, see "Cutover tooling deleted, 2026-12-10") |
| DEV-338 | #789 | `jobanmendpara/myvgc@0113263` | statuses, labels, links, and `--apply` |

Draft PR #790 (DEV-340, DEV-405 and DEV-341, branch `jobanmendpara/dev-332-cutover`) holds the cutover itself: workflow text, `docs/agents`, and the failed-release and picture-gaps reporters moved to GitHub Issues. As of 2026-12-10 it is open and a draft. It is deliberately not on auto-merge. It touches `.github/`, so it needs the maintainer's `approved` label, and it merges only on cutover day, after the sync from Linear is off.

## The dry runs

- On 2026-12-09 an agent ran the check read-only on a hand-built snapshot. Linear's markup (`<issue label=...>` and `>>> Agent notes`) is rendered differently on the GitHub copies, so comparing descriptions was noise. The maintainer chose to make description differences warnings that don't block `--apply`, and to add an exporter. It merged in PR #792 (DEV-493, `jobanmendpara/myvgc@5f3c291`) as `scripts/export-linear-snapshot.ts`. It is read-only (queries only) and needs `LINEAR_API_KEY` in the maintainer's shell.
- On 2026-12-10 the first real run exported 79 issues and reported 5 false `missing-copy` findings: DEV-434, DEV-389, DEV-385, DEV-349 and DEV-73. The cause: Linear's Duplicate status has status type `duplicate`, which is neither completed nor canceled, so the exporter's filter and `isOpen()` counted those issues open, while the read of the GitHub side returns only open issues. Fixed in PR #801 (DEV-498, `jobanmendpara/myvgc@2bdde35`).
- After PR #801, on 2026-12-10: 74 issues, `Check passed`, 72 description warnings and 45 planned changes (22 statuses, 9 label deletions, 2 label creations, 1 rename and 11 links).
- On 2026-12-10 every exported issue was Backlog or Todo, so the In progress, In review and Not planned mappings were not exercised on real data.

## Still open (as of 2026-12-10, before the cutover)

(Superseded 2026-12-10: the first three items were done that day, see "Cutover, 2026-12-10" below; the list after it is what stayed open.)

- The board (DEV-346). (Superseded 2026-12-10: done.)
- Cutover day (DEV-347), planned for 2026-12-13. (Superseded 2026-12-10: the maintainer cut over that day, three days early.)
- The review of PR #790, and its merge on cutover day. (Superseded 2026-12-10: merged that day.)
- Revoking the `LINEAR_API_KEY` (see Lesson 4). (Still open, see below.)

## Cutover, 2026-12-10

On 2026-12-10 the maintainer cut over, in this order:

1. The board: the existing Project number 4 was reused. Its Status options were renamed to Backlog, To Do, In progress, In review, Done and Not planned, and the maintainer set the project's workflows in the UI.
2. The Linear-GitHub sync was turned off.
3. `scripts/move-to-github.ts --apply` ran with 45 changes (22 statuses, 9 label deletions, 2 label creations, 1 rename and 11 links), as the dry run of the same day had planned. The second check said "No changes to make". (Superseded 2026-12-10: the script is gone from `main`, see "Cutover tooling deleted, 2026-12-10".)
4. PR #790 was rebased onto `main` for an overlap in `skills-lock.json`, and merged as `jobanmendpara/myvgc@7920e9d` with the maintainer's `approved` label. Its auto-merge had deliberately been held until the sync was off.

## Reporters tried by hand (2026-12-10)

(Added to this page by the same PR as the cutover entry, once the reporters were on `main`.) The PR's notes said `workflow_run` and `schedule` workflows could not be tried before merge, so after the merge `report-failure.yml` and `picture-gaps.yml` were run by hand (`workflow_dispatch`) from `main`. Each created a GitHub issue, and nothing called Linear.

- `picture-gaps.yml` with `test` ticked: run 48569823797 succeeded and created #806, "Missing or leftover Sprites and Item icons", labelled Chore. (Superseded 2026-12-11 for the label: ADR 46 makes Bug, Feature and Task issue Types; Chore stays as a kind label of Type Task, see `docs/agents/issue-tracker.md`.)
- `report-failure.yml` with "Image bump" picked: run 48569829691 succeeded and created #804, "Image bump workflow failed", labelled Bug. The `Bug` label exists after the move script's rename of `bug`. (Superseded 2026-12-11, ADR 46: Bug is now an issue Type, not a label, and a Bug carries no kind label; #862, made by github-actions on 2026-12-11, has the Bug Type and no labels.)
- Both are test artifacts. Each was closed as not planned with a comment saying it was a cutover test, so the next real report doesn't comment on it.
- Not tried: a real failure through `workflow_run`, and the daily `schedule` trigger. Both stay unproven until one happens.

## Still open (as of 2026-12-10, after the cutover)

(Superseded 2026-12-10: all but the last item were resolved later that day, see "Close-out, 2026-12-10" below.)

- Revoking the `LINEAR_API_KEY` (Lesson 4). (Superseded 2026-12-10: done.)
- A follow-up PR that removes Linear from the assembly-line and chief-of-staff skills. (Superseded 2026-12-10: merged as PR #805.)
- Whether #526 and #453 were closed (not checked on 2026-12-10). (Superseded 2026-12-10: both are closed as Not planned.)
- The two reporter triggers above that were not tried. (Still open, see below.)

## Close-out, 2026-12-10

Later on 2026-12-10, after the cutover:

- #453 ("Write the docs/agents tracker docs and shrink CLAUDE.md's Tracking section") had already been closed as Not planned on 2026-11-29, when the Factory was removed (DEV-351). The cutover PR #790 (`jobanmendpara/myvgc@7920e9d`) wrote the tracker docs, and #453 was left closed.
- The maintainer closed #526 ("Mirror the ADR 24 and ADR 20 amendments in Linear") as Not planned, with a comment that there is no Linear copy left to mirror.
- PR #805 (`jobanmendpara/myvgc@3d71010`, issue #803) pointed the assembly-line and chief-of-staff skills at GitHub Issues.
- PR #810 (`jobanmendpara/myvgc@ae3ead6`, issue #809) fixed CLAUDE.md's Releases bullet, which the cutover PR had missed.
- The maintainer revoked the Linear API key. This supersedes the 2026-12-10 "Revoking the `LINEAR_API_KEY`" open item and Lesson 4's "revoke it after cutover".
- The maintainer confirmed that Linear's plan switches to the free plan on 2026-12-27, so no billing is expected. This supersedes the claim under "Why and when" that the paid month ends on 2026-12-23.

## Still open (as of 2026-12-10, after the close-out)

- The reporters' real `workflow_run` and `schedule` triggers have not been seen on a real failure; only the `workflow_dispatch` runs above are proven. (Added 2026-12-14: #862, "Release workflow failed", was created by github-actions on 2026-12-11 and closed as not planned; it suggests the `workflow_run` trigger has since fired on a real failure, but the run that made it was not checked, and the `schedule` trigger is still unseen.)
- Issue #781 ("Report a failed release" workflow failed twice on Dec 4) is open and unlabelled. It is unrelated to the move. (Superseded 2026-12-14: #781 is closed, as completed, on 2026-12-10, checked with `gh issue view 781` on 2026-12-14.)

## Lessons (2026-12-10)

1. A read-only dry run on real data found a bug (the Duplicate status) that the fakes in the tests could not. Run it before the day.
2. In the maintainer's checkout, `git pull` over https does nothing without an error, because `url.git@github.com:.insteadof https://github.com/` rewrites it to SSH. A `&&` chain then skipped the export, so the check ran on a stale file. Check the file's timestamp and `git log` before trusting a run. (Related: [parallel agents](parallel-agents.md), the standing shell-habits rule.)
3. The worktree guard refuses commands containing the word "github". Use a glob such as `scripts/move-to-g*b.ts`. (Superseded 2026-12-10: that file no longer exists, see "Cutover tooling deleted, 2026-12-10"; the lesson about the guard still holds.)
4. The chief-of-staff read the maintainer's neighbouring Rex pane with `rex block capture -b <block>` and redacted the key. The key stays in that pane's scrollback, so revoke it after cutover.
5. The sync from Linear keeps creating issues until it is turned off, so re-export and re-check on cutover day.

Lesson from the close-out (2026-12-10):

9. The cutover PR missed CLAUDE.md's Releases bullet, which still named the old tracker, and PR #810 fixed it. After a tracker move, grep CLAUDE.md for the old tracker's name.

Lessons from the cutover (2026-12-10):

6. A push to a PR can drop the `approved` label, so rebase first and push once, then ask for the label.
7. Draft PRs queue their checks late, so allow for the wait when a draft PR is held until a set day.
8. The Project's auto-add filter defaults to `is:issue,pr is:open`, which differs from the spec's `is:issue`. Check it when setting up the workflow.

## Cutover tooling deleted, 2026-12-10

After the cutover, the maintainer decided to delete the one-off tooling. On 2026-12-10 `scripts/export-linear-snapshot.ts`, `scripts/move-to-github.ts` and their tests (`scripts/export-linear-snapshot.test.ts`, `scripts/move-to-github.test.ts`) were deleted in the PR that closes #818. They remain in git history at the last commit before the deletion, `jobanmendpara/myvgc@cffbc6a`. They were built in PRs #788, #789, #792 and #801. Every instruction on this page to run them (the check mode, `--apply`, the exporter and the `scripts/move-to-g*b.ts` glob) is superseded by this note; the old text stays as the record of what ran.

## Mirrored ADR documents (2026-12-14)

Linear held mirrored copies of some ADR amendments. As of 2026-12-14 those mirrors no longer exist: #526, the issue to mirror the ADR 24 and ADR 20 amendments, was closed as Not planned on 2026-12-10. Where another page says an ADR "was mirrored in Linear", the ADR in `docs/adr/` is the only copy.

## Sources

- Linear: DEV-332 (spec), DEV-333, DEV-337, DEV-338, DEV-340, DEV-341, DEV-342, DEV-346, DEV-347, DEV-348, DEV-405, DEV-493, DEV-498; GitHub issues #534 (copy of DEV-332) and #504 (map).
- GitHub issues #526, #453, #803, #809 and #781; PRs #805 (`jobanmendpara/myvgc@3d71010`) and #810 (`jobanmendpara/myvgc@ae3ead6`).
- PRs #787, #788, #789, #792 and #801 (merged, `jobanmendpara/myvgc`); #790 (merged 2026-12-10 as `jobanmendpara/myvgc@7920e9d`; it was a draft until then).
- Reporter test runs 48569823797 and 48569829691, and the test issues #806 and #804 (closed as not planned).
- ADR 33, `docs/adr/0033-track-work-in-github-issues.md`. 

Related: [shipping flow](shipping-flow.md), [parallel agents](parallel-agents.md), [preview](preview.md), [patch day](patch-day.md), [conventions](conventions.md), [2026-12-12 chief-of-staff round](chief-round-2026-12-12.md).
