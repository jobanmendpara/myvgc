# Admin calendar round, 2026-12-02

On 2026-12-02 the maintainer asked the chief-of-staff (Rex session `dev-441-chief-of-staff`) to start two agents on DEV-441, "Admin page for the calendar" (map DEV-431, split in DEV-438), and its sub-issues DEV-442 to DEV-449.

## How it runs

As in the [Todo round, 2026-11-30](todo-round-2026-11-30.md): each session is an interactive `claude -w dev-<n> --model opus --permission-mode auto` in its own Rex block, started with Node 24 and `~/Library/pnpm/bin` first on `PATH`, keeping a status file that a Monitor watches, with a cron at :17 and :47 capturing the blocks as a fallback. Briefs and status files are in the chief-of-staff's scratchpad (`8feb56ad-…/scratchpad/briefs`, `…/status`).

## Order (from DEV-441's description)

| Issue | Starts after | Risky |
| -- | -- | -- |
| DEV-442 Store the calendar in the database | wave 1 | yes (migration, ADR 0037) |
| DEV-445 Admin role checked by our own routes | wave 1 | yes (ADR 0038) |
| DEV-443 Today's Regulation from the API | DEV-442 | probably |
| DEV-446 The Superadmin | DEV-445 | probably |
| DEV-444 Web app reads only /api/calendar | DEV-442, DEV-443 | no |
| DEV-447 Calendar edit API | DEV-442, DEV-445 | no |
| DEV-448 Admin page: the calendar | DEV-444, DEV-447 | no |
| DEV-449 Admin page: Users | DEV-446, DEV-448 | no |

## Reserved numbers (2026-12-02)

- ADR 0037 for DEV-442 and ADR 0038 for DEV-445, as the issues themselves name them.
- (Superseded 2026-12-02, about 08:20 CST: PR #702 for DEV-404, from a session outside this round, opened at 14:00 UTC with `docs/adr/0037-mains-required-checks-apply-to-admins.md`, so DEV-442 was moved to ADR 0039, by a message typed into its tab and a comment on DEV-442. Lesson: an ADR number written in an issue isn't a reservation. Check open PRs' `docs/adr` files before a round starts.)
- Migration 0019 is DEV-429's (PR #682, "Add Regulation M-D", open and waiting on `approved` when the round started). DEV-442 got 0020 and was told to seed M-D with #682's dates and rebase once #682 merges. DEV-445 adds no migration.

## Overlap between the two

Both edit `CONTEXT.md`: DEV-445 owns Admin and Superadmin, DEV-442 only Regulation, current Regulation and Season. Both may touch `apps/api/src/app.ts` for middleware.

## Tracker

| Issue | State | PR | Notes |
| -- | -- | -- | -- |
| DEV-442 | #682 merged 2026-12-02 (`jobanmendpara/myvgc@3d63739`); #704 retargeted to `main`, session resumed | #704 | ADR 0039, migration 0020; PR stacked on #682's branch, so its merge is queued only after GitHub retargets it to `main`. Local checks pass |
| DEV-445 | merged 2026-12-02 | #703 | `jobanmendpara/myvgc@71609f2`; ADR 0038, mirrored in Linear as ADR 38. `requireAdmin` and `requireSuperadmin` in `apps/api/src/roles.ts`. Two follow-ups put in DEV-446's brief (a first-account test, narrowing `isSuperadmin`), one as a comment on DEV-448 (role offline). The maintainer then had the DEV-445 session file all three as DEV-450, DEV-451 and DEV-452 (sub-issues of DEV-441), so DEV-446 was told to close DEV-450 and DEV-451 too |
| DEV-442 | merged 2026-12-02 | #704 | `jobanmendpara/myvgc@049ab8d`; ADR 0039, migration 0020. Labelled `approved` twice (see Lessons). Mirrored as ADR 39; ADR 16's mirror marked superseded. Its five follow-ups went into the issues they belong to rather than new issues: pickers and outbox replay as a comment on DEV-444, refusing the name `all` on DEV-447, the `adding-a-regulation.md` rewrite on DEV-448, the Admin hint in the import refusal typed into DEV-443's tab. Its note: drizzle-kit wrote the enum-to-text change without `USING` and put `DROP TYPE` last; both were fixed by hand |
| DEV-443 | merged 2026-12-02 | #709 | `jobanmendpara/myvgc@67698bf`; no risky paths, so no label. Took DEV-442's Admin-hint follow-up. Two follow-ups commented on DEV-444, one filed as DEV-455 |
| DEV-446 | merged 2026-12-02 | #708 | `jobanmendpara/myvgc@5f6263a`; migration 0021, closed DEV-450 and DEV-451 too. Follow-ups: `/api/me` username and the glossary's Superadmin line as a comment on DEV-449; why there's no `usernameValidator` as a comment on DEV-439; DEV-453 (`pnpm screenshots --logged-out`) and DEV-454 (login error for a malformed username) filed |
| DEV-447 | merged 2026-12-02 after the outage | #713 | `jobanmendpara/myvgc@1f552e6`. Follow-ups: the page's use of the routes and the wiki rewrite as a comment on DEV-448; DEV-456 (`ALL_REGULATIONS`) and DEV-457 (serialise calendar edits) filed. No risky paths. Stopped by the usage limit until 11:20 CST, then resumed by itself. At 17:39 UTC its PR had no CI runs: githubstatus.com showed Actions in `major_outage` (confirmed by the chief-of-staff), and no workflow had run in the repo since 15:57 UTC. The session waits in the background and pushes an empty commit if checks don't start after recovery |
| DEV-444 | merged 2026-12-02 | #714 | `jobanmendpara/myvgc@53b888c`; rebased over DEV-447 (`packages/core/src/calendar.ts`). Follow-ups: the Admin-added Regulation smoke test put in DEV-448's brief; three web edge cases filed together as DEV-458 |
| DEV-448 | merged 2026-12-02 (about 20 minutes after start) | #718 | `jobanmendpara/myvgc@9921cc9`; added a plain Dialog to `ui/`. Follow-ups: refreshing the session on focus put in DEV-449's brief; DEV-459 (non-interactive `superadmin` password, for the smoke test) filed; confirming deletes asked of the maintainer. Note: `pnpm screenshots --click Delete` really deletes from the preview database |
| DEV-449 | merged 2026-12-02 | #720 | `jobanmendpara/myvgc@a68bb59`; added `offset` to `GET /api/admin/users`, and kept the Users list out of the device cache. Follow-ups: DEV-460 (ADR 38's password clause), DEV-461 (filter Users to Admins), and `--as` added to DEV-453 |


(Added 2026-12-14, each DEV-N to #N pairing checked by title and PR with `gh`: DEV-457, serialise calendar edits, is #716, merged in PR #872 (`jobanmendpara/myvgc@027dc14`, 2026-12-12). DEV-460, ADR 38's password clause, is #721, merged in PR #869 (`jobanmendpara/myvgc@53e45d1`, 2026-12-12); that closes the clause left open on the DEV-449 row. See the [2026-12-12 chief-of-staff round](chief-round-2026-12-12.md). The Linear mirrors of ADR 38 and ADR 39 named above no longer exist: #526 was closed as Not planned on 2026-12-10, see [Move to GitHub Issues](move-to-github-issues.md). The ADR in `docs/adr/` is the only copy.)

## Outcome

On 2026-12-02 (about 14:08 CST) all eight sub-issues had merged, after about six hours, and the chief-of-staff moved DEV-441 to Done with a summary comment. Two sessions ran at a time when the order allowed; DEV-448 and DEV-449 ran alone. New ADRs: 38 and 39. Migrations: 0020 and 0021. Four PRs needed `approved` (#682, which was outside the round but blocked it, plus #703, #704 twice, and #708). The delays were the label waits, the 5-hour usage limit (until 11:20 CST) and the GitHub Actions outage (about 15:57 to 19:10 UTC), not the builds. Follow-ups filed: DEV-453 to DEV-461 (DEV-450 to DEV-452 were filed by the maintainer through the DEV-445 session and were closed in the round). Open question for the maintainer: should deletes on the Admin page ask for confirmation (from DEV-448)? (Superseded 2026-12-14: the maintainer decided on 2026-12-02 that deletes ask first, filed as #724; PR #776 added the confirmation, `jobanmendpara/myvgc@b29ceed`, 2026-12-05, so `pnpm screenshots --click Delete` in the DEV-448 row no longer deletes.)

## GitHub Actions outage, 2026-12-02

From about 15:57 UTC GitHub Actions was in `major_outage` ("Incident with Webhooks and Actions"). The DEV-447 session's empty commit during the outage started nothing. When githubstatus.com showed Actions `operational` again (seen by about 19:11 UTC), #713's runs started from that empty commit, but #714 (DEV-444), opened during the outage, still had none. Its push events seem to have been dropped, so the chief-of-staff had the session push another empty commit. Lesson: after an Actions outage, check each open PR for runs and push an empty commit to any that has none. The chief-of-staff's Monitor watched githubstatus.com's Actions component, which caught the recovery without polling by hand.

## Decisions asked of the maintainer

- DEV-452: should the Admin menu item show when the app starts offline? On 2026-12-02 the maintainer decided: online only, to revisit if offline access is needed. Recorded on DEV-452 (moved to Done) and in the DEV-448 comment.

## Lessons

- On 2026-12-02 at 08:50 CST the DEV-442 session's foreground poll of #682 ended, and its turn ended with nothing watching #682, so it would not have noticed the merge. Claude Code's suggested prompt in the tab read "#682 has merged, carry on with #704", which was false, so a capture can mislead: check the PR itself. The chief-of-staff typed a message telling it to wait on #682 with a background command. DEV-445 waited correctly, with a background `wait-for-checks.sh` loop. Future briefs should say: wait on a PR or label with a background command, so the session is woken. (Superseded 2026-12-14: as of `jobanmendpara/myvgc@c38a5e9`, CLAUDE.md's "Wait in the foreground" is the rule: run `scripts/wait-for-checks.sh <n>` in the foreground until it exits, and stop and tell the maintainer on exit 5; a background wait is not the rule.)
- On 2026-12-02 #704, opened stacked on #682's branch, was retargeted to `main` by GitHub when #682 merged, but its checks weren't re-run: `smoke` stayed SKIPPED (it runs only for PRs into `main`), so #704 sat BLOCKED with `approved`. A push is needed after the retarget. The chief-of-staff told the session to rebase and push. Stacking a PR saves waiting but costs this extra push. The force-push also took the `approved` label off (the gate removes it on a new push), so the maintainer had to label #704 twice. Next time, retarget and push before asking for the label.

Related: [parallel agents](parallel-agents.md), [shipping flow](shipping-flow.md), [adding a Regulation](adding-a-regulation.md), [Move to GitHub Issues](move-to-github-issues.md), [2026-12-12 chief-of-staff round](chief-round-2026-12-12.md).
