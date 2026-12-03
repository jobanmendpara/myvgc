# Screenshots round, 2026-12-03

On 2026-12-03 (about 12:00 CST) the maintainer asked the chief-of-staff (Rex session `dev-409-413-agents`) to start two agents on DEV-409 ("Let pnpm screenshots hover, and run a step at one width only") and DEV-413 ("pnpm screenshots --editor-layout, for the Slot rail and Slot strip"). Both were filed by the [Todo round, 2026-11-30](todo-round-2026-11-30.md), whose sessions wrote one-off Playwright scripts because `pnpm screenshots` couldn't hover, take a step at one width, or set the new Display options. See [Preview](preview.md).

## How it runs

As in the [Admin calendar round](admin-calendar-round-2026-12-02.md): each session is an interactive `claude -w dev-<n> -n DEV-<n> --model opus --permission-mode auto` in its own Rex tab (named `DEV-409`, `DEV-413`), started with Node 24 and `~/Library/pnpm/bin` first on `PATH`, keeping a status file that a Monitor watches, with a cron at :17 and :47 capturing the tabs as a fallback. Briefs and status files are in the chief-of-staff's scratchpad (`2bebaff0-…/scratchpad/briefs`, `…/status`).

## Overlap and how it was split

As of `jobanmendpara/myvgc@1bd5633`, both issues change `e2e/scripts/screenshot-args.ts`, `e2e/scripts/screenshots.ts`, their test, `--help` and `docs/wiki/preview.md`, so they were started in parallel with ownership split in the common brief:

- DEV-413 owns `PAGE_SETTINGS` and which widths a page setting applies at. Because adding a setting renames every Teams shot, it also adds DEV-306's Details style (`--details-style`), which `PAGE_SETTINGS` lacked at `1bd5633`. Preferred design: a setting that applies at desktop width only, so the phone shot is still saved.
- DEV-409 owns steps: `--hover` and one-width steps.
- Both keep `--help` and `preview.md` edits additive; whichever merges second rebases.

No ADR or migration expected; next free were ADR 0042 and migration 0022 at the start. Neither session took one. (On 2026-12-03 ADR 0042 was taken by DEV-477, PR #757, merged at 15:26 CST, outside this round.)

## Tracker

| Issue | State | PR | Notes |
| -- | -- | -- | -- |
| DEV-409 | merged 2026-12-03 (14:48 CST) | #755 | `jobanmendpara/myvgc@87d85bd`; `--hover` (desktop only; `--phone-hover` refused), `--phone-click` and `--desktop-click`, each taking `--within` and `--nth`. `Shot.clicks` became `Shot.steps`, `ambiguousClick` became `ambiguousStep`, and a hover is redone after the window grows, which had scrolled the pane back and closed the card. After the rebase it uses #754's `WIDTHS` and `Width`, and `screenshots.ts`'s viewports became `VIEWPORTS: Record<Width, …>`, so #754's "one list of widths" follow-up was done here. The session closed before writing follow-ups or Notes to its status file, so none were filed from it. History: Opened #755 before #754 merged; at 14:30 CST #755 was `DIRTY` (conflicts with #754, expected) and the session was stopped by the weekly usage limit, set to continue at 2026-12-06 16:00 CST. A note on #754's `WIDTHS`/`Width` exports and its follow-up (one list of widths) was typed into the tab before the stop. The chief-of-staff hit the same limit, so the fallback cron was replaced by a one-shot check at 16:23 on 2026-12-06. (Superseded 2026-12-03, 14:41 CST: the maintainer restored usage ("usage is back"); the session resumed, rebased and force-pushed #755, and the one-shot was replaced by the :17/:47 fallback again) |
| DEV-413 | merged 2026-12-03 | #754 | `jobanmendpara/myvgc@0c6074b`; `--editor-layout` and `--details-style`; `PageSetting` gained an optional `widths` (Editor layout: `['desktop']`, so the phone shot is still saved but not named for it); `screenshot-args.ts` exports `WIDTHS` and `Width`; `MAX_NAME` 100 → 160. Took 4 `wait-for-checks.sh` runs (~11 min). Follow-up DEV-486 (open a build without naming a species: without the click, a Slot rail shot looks like Whole form). Its second follow-up, one list of widths, was handed to DEV-409's rebase instead of filed |

## Outcome

On 2026-12-03 both issues merged: DEV-413 at about 12:06 CST (#754), DEV-409 at 14:48 CST (#755), about three hours after the start, including a weekly-usage-limit stop that the maintainer lifted after about 10 minutes. As expected, the second PR had to rebase onto the first (`DIRTY`), and the split between steps and `PAGE_SETTINGS` kept it to one rebase. Follow-up filed: DEV-486. As of `jobanmendpara/myvgc@87d85bd`, `pnpm screenshots` can hover, take a step at one width, and set the Editor layout and Details style, which the [Todo round, 2026-11-30](todo-round-2026-11-30.md) sessions had needed one-off Playwright scripts for.

## Lessons

- Two tickets on the same script can run in parallel if the brief splits ownership by concept (here, steps vs page settings) and tells the first to merge to export what the second can reuse. The chief-of-staff typed #754's exports into DEV-409's tab when #754 merged, so the rebase also folded in #754's refactor follow-up.
- On 2026-12-03 the chief-of-staff's session was closed before it committed this page; it was reopened by another session to finish. The DEV-409 tab was gone too, and its status file still said `working` after the merge, so its follow-ups (if any) were lost. Lesson: write the wiki page through a PR when the round ends, not leave it uncommitted in the main checkout, which another session may switch to its own branch; and ask sessions to write `STATE: merged` with follow-ups before their last `wait-for-checks.sh` exits 0 is reported.
