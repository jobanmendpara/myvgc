# Adding a Regulation

The checklist for the human PR that adds a new Regulation. Written on 2026-11-30 for [DEV-382](https://linear.app/mendpara/issue/DEV-382), part of the map [DEV-363](https://linear.app/mendpara/issue/DEV-363). Every file and line below was checked against `jobanmendpara/myvgc@2b845aa` unless another commit is named. When the code moves, add a dated note under the step instead of rewriting it (see [conventions](conventions.md)).

## Why this is a human PR

- A new Regulation needs a release (ADR 16, `docs/adr/0016-season-and-regulation-calendar-in-core.md`). Its dates are announced at least 30 days ahead, so on 2026-11-30 the DEV-363 map kept it a human PR and only automated noticing it.
  - (Superseded 2026-12-02: [DEV-442](https://linear.app/mendpara/issue/DEV-442) moved the calendar into the database (ADR 39, `docs/adr/0039-the-calendar-lives-in-the-database.md`). A new Regulation's dates come from an Admin or from a fill-blanks data migration; only the mod mapping (step 3) needs code. How this page is rewritten is [DEV-438](https://linear.app/mendpara/issue/DEV-438)'s call. Until then, read steps 1 and 2 with the notes under them.)
- The notice: a test fails when `@pkmn/mods` ships a Champions mod (`champions*`) that `ChampionsMod` doesn't list, and its message points at this page. That test arrives with [DEV-374](https://linear.app/mendpara/issue/DEV-374); as of `jobanmendpara/myvgc@2b845aa` it isn't on `main` yet. (Superseded 2026-11-30: DEV-374 merged in PR #609 (`jobanmendpara/myvgc@f438333`); the test, "lists every Champions mod @pkmn/mods ships", is in `packages/core/test/calendar.test.ts` (`jobanmendpara/myvgc@508f859`).)
- When @pkmn ships a new Regulation, the `champions` mod silently moves to it and the previous Regulation gets its own mod (ADR 18, `docs/adr/0018-warn-about-illegal-teams.md`: "Context" and "Consequences"). A data bump that brings a new mod therefore can't merge on its own: the mapping below must change in the same PR, or every Team in the old Regulation would be judged against the new rules.

## The worked example

- MyVGC has not been through a Regulation change yet. Both mods it uses, `champions` (M-C) and `championsregmb` (M-B), were already in `@pkmn/mods` 0.10.13 when legality was added on 2026-11-05: DEV-53 (`jobanmendpara/myvgc@4ca3782`) added `REGULATION_MODS`, `modDexes` and the `championsregmb` import, and DEV-54 (`jobanmendpara/myvgc@13bcf87`) added learnsets, with M-B's mod inheriting M-C's. Those two commits, among those `git log -S championsregmb` lists, are the closest thing to a worked example: they show every place a second mod had to be wired in. The first real change will be the one after M-C.
- As of 2026-11-30, `packages/core/src/calendar.ts` gives M-C the end date 2026-12-01, and no later Regulation is listed. Per DEV-363, `@pkmn/mods` 0.11.0 (published 2026-11-09) still ships only `champions` and `championsregmb`. Until a release adds the next one, `regulationOn()` gives M-C for every later day.

## Before you start

- [ ] Find the dates and sources: the official announcement for the new Regulation's start (and the previous one's end, if it changed). Add them to `docs/research/pokemon-champions-data.md`, which `calendar.ts` names as its source.
- [ ] Find the new mod: read the `exports` of `node_modules/@pkmn/mods/package.json` (it can't be `require`d; read the file) for a new `./champions*` entry, and `build/<mod>/index.d.ts` for what it exports. Showdown names older Regulations' mods `championsreg<letters>`, as `championsregmb` for M-B, so expect the outgoing Regulation's mod to be something like `championsregmc`.
- [ ] Decide the order. If the dates are known before @pkmn ships the mod, the calendar can ship first with the new Regulation mapped to `null` (its Teams show "Not checked", as M-A's do), and the mod follows in the bump PR. If the mod has already shipped, do everything below in one PR on top of the bump (the Renovate branch, once it exists, or a branch that includes the bump).

## The checklist

### 1. The Regulation and its dates, in core

- [ ] `packages/core/src/team.ts`: add the Regulation to `REGULATIONS` (oldest first). Every Zod schema that takes a Regulation (`teamFieldsSchema`, `tournament.ts`, `dashboard.ts`'s filters, `data-export.ts`) and every web picker (`TeamFieldsSection.vue`, `TournamentForm.vue`, `DashboardFilters.vue`) reads this list, so none of them needs editing. The Grouped List style (`list-style.ts`) also reads it, newest first.
- [ ] `packages/core/src/team.ts`: move `DEFAULT_REGULATION` to the new one. **Teams don't follow the calendar**: a new Team's Regulation comes from `BLANK_TEAM_FIELDS`, which uses this constant, so the Team builder and paste import keep offering the old Regulation until it moves.
- [ ] `packages/core/src/calendar.ts`: give the outgoing Regulation its `end` in `REGULATION_PERIODS`, if it hasn't one, and add the new period with its `start` (and `end` only if announced). Tournaments default to the Regulation in force on their start date through `regulationOn()` (API `routes/tournaments.ts`, web `TournamentForm.vue`, `lib/tournament-form.ts`, `lib/outbox-apply.ts`), and the dashboard and `/api/calendar` use `currentRegulation()`, so they follow the dates with no other change.
- [ ] `packages/core/src/calendar.ts`: if the new Regulation starts a new Season (after Worlds), add it to `SEASONS` and give the old Season its `end`.
  - (Superseded 2026-12-02, DEV-442: `REGULATIONS`, `REGULATION_PERIODS` and `SEASONS` are gone. `Regulation` is a string and the schemas check only its shape; the API checks it against the install's calendar. The dates live in the `regulation` and `season` tables. Until the web app reads the calendar only from `/api/calendar`, its pickers and offline defaults use `BUNDLED_CALENDAR` in `calendar.ts`, so add the new period there too. `DEFAULT_REGULATION` still moves by hand until it goes.)
  - (Superseded 2026-12-02, DEV-443: `DEFAULT_REGULATION` is gone and `BLANK_TEAM_FIELDS` has no Regulation. A new Team follows the calendar: the API fills in `currentRegulation(calendar, today())` when none is sent, and the web app's Team forms start in the `currentRegulation` that `/api/calendar` last answered (`useCurrentRegulation`). Nothing moves by hand.)

### 2. The database

- [ ] Run `pnpm --filter @myvgc/api db:generate`. `apps/api/src/db/team-schema.ts` builds the `regulation` Postgres enum from `REGULATIONS`, so drizzle-kit writes an `ALTER TYPE "public"."regulation" ADD VALUE '<new>'` migration in `apps/api/drizzle`.
- [ ] **Don't move the column default in the same release.** `team.regulation` has `.default('M-C')` in `team-schema.ts`. Drizzle's migrator runs every pending migration in one transaction (`drizzle-orm/pg-core/dialect.js`, `migrate()`), and Postgres refuses a new enum value used in the transaction that added it. Checked on 2026-11-30 with PGlite: `ALTER TYPE r ADD VALUE 'b'` then `ALTER TABLE t ALTER COLUMN x SET DEFAULT 'b'` in one transaction fails with `unsafe use of new value "b" of enum type r`. The tests may still pass, since they build a fresh database, while an existing install fails at start-up. The API never relies on that default (`newTeamSchema` always fills the Regulation from `DEFAULT_REGULATION`), so leave it, or drop it in a later release.
  - (Superseded 2026-11-30: [DEV-391](https://linear.app/mendpara/issue/DEV-391) dropped the default in migration `0018_team_regulation_no_default.sql`. `team.regulation` has no default now, so there is nothing to move: every insert names its Regulation.)
- (Superseded 2026-12-02, DEV-442: migration `0020_calendar.sql` dropped the `regulation` enum; the columns are `text` with a foreign key to the `regulation` table. A release that ships new dates writes a hand-written data migration like the seed in `0020_calendar.sql`: `INSERT … ON CONFLICT DO NOTHING`, and an `end` set only where it is still null, so an Admin's edits always win.)

### 3. The mods: moving `champions` and adding the old Regulation's own

- [ ] `packages/core/src/calendar.ts`: add the outgoing Regulation's mod to the `ChampionsMod` union, and in `REGULATION_MODS` point the outgoing Regulation at it and the new Regulation at `champions`. `champions` always holds the latest Regulation.
- [ ] `packages/core/src/champions.ts`: import the new mod (`import * as championsRegMcMod from '@pkmn/mods/championsregmc'`, say) and add it to `modDexes` after `champions`. Name look-ups search `modDexes` in order, latest first, so the order matters.
- [ ] `packages/core/src/champions.ts`: add it to `modLearnsets` as `[itsOwnMod.Learnsets, latestLearnsets]`. An older mod holds only the learnsets it changes. Check its `Scripts.inherit`: as of 0.10.13 `championsregmb` inherits from `champions`. If @pkmn chains them (an older mod inheriting from the next older one), the older entries need the whole chain, not just `latestLearnsets`.
- [ ] `packages/core/src/pkmn-mods.d.ts`: add a `declare module '@pkmn/mods/<mod>'` block listing the exports in its `build/<mod>/index.d.ts`. `@pkmn/mods`'s `exports` doesn't point at its own types, so TypeScript can't find them otherwise.
- [ ] The Pokédex reads `modDexes.champions` only (`packages/core/src/pokedex-data.ts`), so it shows the new Regulation's data with no change. The Teamsheet writer looks species up across all of `modDexes` (`teamsheet-writer.ts`), so it picks the new mod up too.

### 4. Legality rules

- [ ] `packages/core/src/legality.ts`: `BANNED_TAGS` (Mythical, Restricted Legendary) is hard-coded, not read from each mod (ADR 18). Compare the new Regulation's rules (Showdown's `data/mods/champions/rulesets.ts` and the format in `formats.ts`) with it, and with Species Clause and Item Clause. If a rule changed, the change needs a per-Regulation rule and an amendment to `docs/adr/0018-warn-about-illegal-teams.md`; ADRs are a risky path, so that PR waits for the `approved` label.
- [ ] Look at what the new Regulation adds and drops (new species, Megas, items, moves) and pick one of each for the tests below.

### 5. The Official Team List PDF

- [ ] ADR 18 (`docs/adr/0018-bundle-official-team-list-pdf.md`, "Watch for reissues") asks for this at the start of each Regulation: download the PDF from the official URL in that ADR and compare its SHA-256 (`shasum -a 256`) with `TEAM_LIST_SHA256` in `packages/core/src/teamsheet-writer.ts`.
- [ ] If it changed, it is its own piece of work, not part of this PR: the new file replaces `apps/api/assets/team-list/play-pokemon-vg-team-list.pdf`, the hash moves, and the form field rectangles (ADR 25, `docs/adr/0025-teamsheet-export-fills-form-fields.md`) must be measured again. File an issue for it.

### 6. Tests

These tests name Regulations or depend on today's date, as of `jobanmendpara/myvgc@2b845aa`:

- [ ] `packages/core/test/calendar.test.ts`: add the new Regulation's first day (and last, if known) to the `regulationOn` table, and the outgoing one's last day; move "after every known end date" to the new Regulation.
- [ ] `packages/core/test/legality.test.ts`: the `REGULATION_MODS` `toEqual` lists every mapping. Add cases that judge the same Team in the old and new Regulation: something the new one drops is still legal in the old one, and something it adds is illegal in the old one. Most other cases judge against M-C; once M-C has its own mod, check they still say what they mean.
- [ ] `apps/api/test/team-legality.test.ts`: the "judged against the Tournament's Regulation" cases use M-B and M-C; add one across the new boundary.
- [ ] `apps/api/test/dashboard.test.ts`: "defaults to the current Regulation" looks up wins in `{ 'M-A': 1, 'M-B': 1, 'M-C': 2 }[current]`, with `current` from today's date. On the new Regulation's start date this gives `undefined` and the test fails, even with no code change, so add the new Regulation (and a Tournament in it) in this PR.
- [ ] `apps/api/test/preview-seed.test.ts`: the seeded Teams must be legal and the seeded Tournament is in `currentRegulation(today())`. From the start date the seed's Teams (`apps/api/scripts/preview-seed.ts`) are judged against the new Regulation, so check they stay legal in it.
- [ ] The unknown-Champions-mod test from DEV-374 passes once `ChampionsMod` lists the new mod.
- [ ] `e2e/tests/smoke.spec.ts`, which CI runs on every PR (there's no need to run it locally): it expects new Teams in `DEFAULT_REGULATION`, as in `"This Team isn't legal in M-C."`, `'Illegal in M-C'` and `'Venue Team (Reg M-C)'`. Update those strings, and check that its Incineroar builds (Levitate, Psychic) still break the new rules for the same reasons.
  - (Superseded 2026-12-02, DEV-443: the smoke test reads the new Team's Regulation from `/api/calendar`, so only the strings naming M-C on purpose need checking.)
- [ ] Run `pnpm typecheck`, `pnpm lint` and `pnpm test`.

### 7. By hand in `pnpm preview`

`pnpm preview` seeds a Team and a Tournament in today's Regulation (see [preview](preview.md)). Before the start date it still seeds the old one.

- [ ] New Team (paste and Team builder): the Regulation picker lists the new Regulation and starts on it.
- [ ] A Team with a species the new Regulation drops: legal in the old Regulation, "Illegal in <new>" in the new one, with the problem next to that Pokémon build.
- [ ] New Tournament: a start date before the boundary picks the old Regulation, one after picks the new.
- [ ] Teams list in the Grouped style: the new Regulation's group comes first.
- [ ] Dashboard and Statistics: the Regulation filter lists the new one, and marks it current once today is past the start date.
- [ ] Pokédex: a species or move the new Regulation changes shows its new data.
- [ ] Teamsheet export of a Team still downloads.

### 8. Ship it

- [ ] Ship per [shipping flow](shipping-flow.md). A new Regulation needs a release (ADR 16). From DEV-378 (2026-11-30), a PR that is also a data bump (it moves the @pkmn pins, as when it brings the new mod) releases the next patch version by itself when it merges (ADR 34). Any other Regulation PR releases nothing by itself, so tag one after it merges.

Related: [shipping flow](shipping-flow.md), [preview](preview.md).
