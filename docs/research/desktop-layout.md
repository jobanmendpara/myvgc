# A Pikalytics-style desktop layout: how big, and what it costs to maintain

Research for MYVGC-966, 2026-12-31.

**Answer.** Not drastic, if it stays one codebase. A sidebar alone (A) is a small change. Sidebar plus desktop page layouts (B) is medium, mostly in templates, with no API, data or domain changes (my judgement). Separate desktop and mobile view trees (C) is large and roughly doubles UI upkeep (guess). Recommended: B, delivered as A first, then one page at a time. Mobile can stay exactly as it is.

All sizes and costs below are estimates, not measurements.

## What is there today (measured)

- Shell: one layout, `apps/web/app/layouts/default.vue` (101 lines). Header; main-area tabs from `md`; `MainMenuDrawer.vue` below `md` (110 lines). Nav items are one array, `app/lib/areas.ts`.
- Desktop already differs from phone in one main way: list-and-detail at `lg` for any page with `meta.listDetail` (`components/ListDetail.vue`, 85 lines; `composables/useWideLayout.ts`). Used by Tournaments, Teams, Opponents and Pokédex.
- Page width is capped at `max-w-7xl`, centred (`default.vue`; DESIGN.md "Layout").
- Responsive prefixes are light: 54 files, `sm:` 92, `md:` 32, `lg:` 8, `max-sm:` 3 (`grep -rhoE '(max-)?\b(sm|md|lg|xl|2xl):'` over `apps/web/app`). Most pages have no desktop-specific arrangement.
- `useWideLayout()` is called in 5 files plus `useNewTeamCancelTo`: layout, ListDetail, ListBackLink, TeamBuilder, DisplayOptionsButton.
- Layout-independent code (`wc -l`): `app/lib` 5,884, `app/composables` 1,243, `packages/core/src` 8,630, `apps/api/src` 4,441.
- UI code: 48 `ui/` files (1,137 lines of .vue), other components 11,107, pages 3,300. Across components and pages, about 8,500 lines are template and 5,700 script (sed split).
- `components/ui` has no table or sidebar component. Tables are the `.data-table` class (`StatisticsTable.vue`, dashboard page).
- Statistics tables already sort by column (`StatisticsTable.vue`); filters are shared (`DashboardFilters.vue`); search logic is shared (`useListSearch`).

## Tests

- `e2e/playwright.config.ts`: two projects, 375x800 and 1280x800; one `smoke.spec.ts` (2,655 lines) runs on both. Some tests also resize to 1100 and 700 (lines 360, 522, 547, 1483).
- Selectors are mostly role, label and text (about 560 matching lines) plus test ids (226); few CSS locators (31) (`grep -c` in `smoke.spec.ts`).
- Shell coupling is concentrated: `openArea`, `openAccountMenu`, `accountItem` (lines 31-51). A sidebar that keeps a navigation named "Main" and an "Account" button needs little test change (inference, not run).
- One locator scopes to `header` (line 2084, sync mark).
- `apps/web/test` holds 42 test files; a grep for `@vue/test-utils`/`mountSuspended` found no component tests, so layout is covered by e2e and `pnpm screenshots` (375 and 1280, `e2e/scripts/screenshots.ts:132`).

## The one real constraint: width

A persistent sidebar (guess: about 224px) takes width from layouts that key off the *viewport*:
- At 1024px: 800px left, minus a 320-360px list column (`lib/list-style-look.ts`), leaves about 440-480px for the pane.
- `TeamBuilder.vue:98` switches its Pokédex entry column at `min-width: 1280px`, and `:119-121` uses fixed columns (26rem, 20rem, 28rem).
- Smoke test line 365 expects a 448px editor with the entry beside it at 1100px.

So show the sidebar from `xl` or make it collapsible, or move these breakpoints to container queries (the pane is already a size container, `ListDetail.vue`).

## Calibration: how big was list-and-detail?

`git show --shortstat`, 2026-11-11:
- Tournaments `683f140` 9 files +233/-81; Teams `6bc4f94` 10, +166/-78; Opponents `1e88baf` 6, +243/-111; discard prompts `75353f3` 6, +122/-53; List styles `ad91082` 19, +719/-240.
- About 1,500 lines added over five commits, tests included. The app was smaller then.
- It left a later bug: forms remounted when crossing the breakpoint (`5dfaf07`, MYVGC-918).
- The phone menu drawer (`3bab333`) was 5 files, +207/-93, most of it the smoke test.

## Options

### A. One codebase, new desktop shell only
- Files: `layouts/default.vue`; new sidebar component; `lib/areas.ts` (groups, icons); `AccountMenu`/`DisplayOptionsButton`/`ThemePicker` placement; `DESIGN.md`; smoke test helpers; breakpoint fix in `TeamBuilder.vue`/`ListDetail.vue`.
- Size (estimate): 5-10 files, 250-500 lines.
- Per new feature: about the same as today. A new area is one `AREAS` entry.
- Limit: pages look as now, only beside a sidebar. Sidebar *search* (Pikalytics style) would be a new feature (global search), not a layout change; not included.

### B. A plus desktop page layouts, same components and data
- Dashboard: card grid and right rail. The data exists in `DashboardView` (tiles, by Team, Opponents, Placements); `pages/dashboard/index.vue` (322) and `DashboardSkeleton.vue` change. Splitting cards into components would help.
- Statistics: denser tables, filter chips (`pages/statistics`, `StatisticsTable`, `DashboardFilters`, skeleton).
- Lists: dense sortable tables for Teams, Tournaments, Opponents conflict with the list column. This is the biggest design choice: keep list-and-detail (cheap), or give the list page a full-width table when nothing is selected (new table component, sorting, outbox marks, row selection, List style and Sprite style behaviour).
- Every skeleton must mirror its new layout (DESIGN.md "Loading"), and every Display option must work on it (DESIGN.md "Display options").
- Size (estimate): 20-35 files, 1,500-3,000 lines changed, including A. Without list tables, the low end.
- Per new feature (estimate): small extra, say 10-25% on UI-heavy pages, little on forms. You decide where a new card goes at desktop width. Checking both widths is already required (DESIGN.md "Do and don't"; two Playwright projects).

### C. Separate desktop and mobile view trees
- Files: most pages and view components get a second version; shared logic must first be pulled out of page `<script>` blocks; a device switch in routing or layouts; `DESIGN.md`; a split or branching smoke test.
- Size (estimate): 60-100 files, 6,000-10,000 new lines.
- Per new feature (guess): 1.6-2x the UI work, two templates, two skeletons, both Display option behaviours, and drift between them.
- Extra risk: swapping trees on resize throws away typed input unless designed around (the MYVGC-918 problem); more code in the offline bundle.
- No reason found in the code to do this: ADR 17's outbox and queries are already layout-independent.

## Process notes
- This changes DESIGN.md "Layout" and needs a decision log row. DESIGN.md says the maintainer picks designs from options on real pages first. ADR 53's visual language (Broadcast) can stay: take Pikalytics' structure, not its styling. I see no need for a new ADR (judgement).
- Suggested order: prototype the sidebar plus Dashboard, compare screenshots at 1280 and 1024, then decide on list tables.
- Nothing was run or built.

## What is being borrowed

From the maintainer's screenshot of Pikalytics' home page on a desktop, and <https://www.pikalytics.com/> (a stored copy, read 2026-12-31):

- A persistent sidebar with search and grouped links (Meta; Teams & Sets; Database & Tools; More & Labs), which can collapse.
- A centred column with a page hero, then a two-column grid of cards.
- A dense ranked table with filter chips, beside a narrow right rail of secondary lists.

Its phone layout (a fixed bottom bar and a full-screen menu) is not being borrowed.
