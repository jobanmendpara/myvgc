# 42. Sprites and Item icons follow the data

Date: 2026-12-03
Status: Accepted (DEV-463, DEV-477). Amends the "Upkeep" decisions of ADR 29 and ADR 32, and ADR 34 (what releases by itself). Amended by ADR 43: every merge releases, so the widened `auto-release.yml` path list is gone.

## Context
Under ADR 41 a Data bump can reach a PR within about a day of Showdown and merge by itself. Images are a second gate. `packages/core`'s tests require a row and a committed file for every Champions species, form and held item (ADRs 29 and 32), so a Data bump that adds one fails the required checks until a person adds rows and runs `pnpm sprites:update`, which needs the files upstream.

The UI already copes with a missing image, in every Sprite style: `Sprite.vue` shows a dashed circle of the Sprite's size and `ItemIcon.vue` an empty gap of the icon's size. Only the tests block the bump.

DEV-473 measured the lag on Regulation M-D (the research is `docs/research/dev-473-day-one-images.md` on the branch `research/day-one-images`, and `docs/research/champions-data-sourcing.md` sums it up). All 12 of M-D's held items already had Item icons at the pinned PokeAPI commit. `smogon/sprites`' `src/champions/` had M-D's Sprites 1.5 hours after M-D went live. PokeAPI didn't have them yet when either document was written; it merged them afterwards, at 35.5 hours (PokeAPI/sprites#307). The research recommended `smogon/sprites`; DEV-463 decided against it.

## Decision
- **A Data bump may merge with missing Sprites and Item icons.** Until the files arrive, the gap stands in for the picture and the name shows as usual. No placeholder image is committed: the gap already is one.
- **Coverage becomes a report.** "A row for every Champions species, form and held item" moves out of the required tests into a scheduled check that opens a Linear issue, or comments on the open one, as `report-failure.yml` does for a failed release. Amended 2026-12-10 (ADR 33): the issue is now a GitHub issue. Amended 2026-12-16 (ADR 48): it is now an Orbit task. A CI job that isn't required was rejected as the only signal: a red check on a bot PR that has already merged is easy to miss. "Every row has a file and every file a row" stays a required test.
- **An automated image bump fills the gaps.** It bumps the committed Sprites and Item icons, not the Docker image. A scheduled workflow derives the missing rows by rule, checks that the files exist upstream, runs `pnpm sprites:update` and opens a PR through the same GitHub App as the Data bump (ADR 41). The files still come from a pinned commit, which the image bump moves forward when they are only in a newer one. The PR auto-merges on the required checks and releases on merge: `auto-release.yml` is widened to changes under `apps/web/public/sprites/` and `apps/web/public/item-icons/`.
- **Sources are unchanged.** Sprites, Item icons and Type icons stay with PokeAPI at a pinned commit.
  - `smogon/sprites`' `src/champions/` was considered for Sprites and rejected. It has the same art sooner, but PokeAPI is the one source that invites downloading, and 35.5 hours is inside the day-1 floor (24 hours after Showdown's data for the Regulation is complete, which for M-D was 52.5 hours after go-live).
  - A setting that lets each User pick the source was rejected: the same art, twice the files, and no change to the licensing risk.
- **Licensing** is reviewed again before the hosted service takes payments (`docs/risks.md`).

## Consequences
- Images no longer hold back a Data bump. A new species or held item shows with a gap until an image bump brings its picture, which for a Sprite waits on PokeAPI. M-D's 35.5 hours and M-C's day are not a promise: PokeAPI had M-A's Sprites after 108 days and M-B's after 38.
- An image bump is a second kind of bot PR that merges and releases by itself. It changes `packages/core/src/sprites.ts`, `packages/core/src/icons.ts` and the committed files, none of them risky paths, so no person reviews the art; the guard is the required checks. Adding the workflows and widening `auto-release.yml` change `.github/`, a risky path.
- Sprites, Item icons and Type icons share one pinned commit, and `pnpm sprites:update` rewrites all three, so moving the pin can also change existing art. A change to Type icons alone releases nothing by itself.
- Each image bump adds files to the repository, the image and the service worker's precache. A device gets them with the next release, after Reload (ADR 17).
- A row the rule can't derive is still a person's job, and the report keeps naming it until someone adds it.
- The tests that no row is for something outside Champions would also fail a Data bump that removes a species or held item, so DEV-482 moves them to the report too.
- The work is split into DEV-482 (the report) and DEV-483 (the image bump, which needs the GitHub App from DEV-481). Until DEV-482 merges, coverage is still a required test; until DEV-483 merges, a person adds rows.
