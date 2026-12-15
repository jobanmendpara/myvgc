# A new Regulation: mapping its mod and shipping its dates

What to do when a new Regulation is announced. First written on 2026-11-30 as "Adding a Regulation", the checklist for the human PR that added one, for [DEV-382](https://linear.app/mendpara/issue/DEV-382), part of the map [DEV-363](https://linear.app/mendpara/issue/DEV-363). Rewritten on 2026-12-02 for [DEV-444](https://linear.app/mendpara/issue/DEV-444), once the calendar became data (ADR 39, `docs/adr/0039-the-calendar-lives-in-the-database.md`): a Regulation's dates and its mod now travel separately. Claims checked against `jobanmendpara/myvgc@67698bf` unless another commit is named; the 2026-11-30 steps were checked against `jobanmendpara/myvgc@2b845aa`. When the code moves, add a dated note under the step instead of rewriting it (see [conventions](conventions.md)).

## Two halves

As of 2026-12-02 (`jobanmendpara/myvgc@67698bf`, plus DEV-444):

- **Dates** are data on each install: the `regulation` and `season` tables. An Admin enters them on the Admin page, and a release that knows them may fill in what an install lacks. Neither needs the other. See [Dates](#dates).
- **The mod** (which Showdown mod holds a Regulation's rules) is code, keyed by the Regulation's name in `REGULATION_MODS`. Until a release maps a name, Teams in that Regulation show "Not checked". See [The mod](#the-mod).
- The web app reads the calendar only from `/api/calendar` (DEV-444): the bundle carries no calendar, so an Admin's edit reaches every User's device on their next visit, with no release.

## Why the mod is still a human PR

- (Added 2026-12-04, [DEV-430](https://linear.app/mendpara/issue/DEV-430): M-D is mapped to `champions`, and M-C, which Showdown gave no mod of its own, to `championsregmc`, a frozen copy under a name of MyVGC's. See [The M-D change](#the-m-d-change) for the steps it took.)

- (Added 2026-12-03, DEV-480, `jobanmendpara/myvgc@c143cee`: the data is no longer @pkmn's. It is extracted from Showdown into `packages/core/data/showdown/` (ADR 41, `docs/adr/0041-game-data-is-extracted-from-showdown-at-a-settled-commit.md`), so a Regulation no longer waits for a third party's release, and the @pkmn claims below are history. The test is now "lists every Champions mod Showdown has", which reads `data/showdown/mods.json`: every `champions*` mod Showdown had at the commit last extracted.)
- (Added 2026-12-03, DEV-480, `jobanmendpara/myvgc@c143cee`: `champions` is frozen at M-C's commit (`FROZEN_MODS` in `packages/core/scripts/extract-showdown.ts`), so a data bump doesn't change its data. "Holds the data of the Regulation REGULATION_MODS maps to champions" therefore can't notice a Regulation that Showdown adds inside `champions`, as it did M-D, while the freeze lasts.)
  - (Superseded in part 2026-12-04, DEV-481, `jobanmendpara/myvgc@32a36ae`: `FROZEN_MODS` is now in `packages/core/scripts/showdown-data.ts`. Superseded again 2026-12-11, #749 (`jobanmendpara/myvgc@fe6ef63`): it is now in `packages/core/src/showdown-commits.ts`, see "The M-D change" below.)
- (Added 2026-12-04, [DEV-481](https://linear.app/mendpara/issue/DEV-481), `jobanmendpara/myvgc@32a36ae`: data bumps are opened by a scheduled workflow (see [patch day](patch-day.md#data-bump)). While a bump PR is open on `data-bump/showdown`, a push to it takes it over from the workflow.)
- When @pkmn ships a new Regulation, the `champions` mod silently moves to it and the previous Regulation gets its own mod (ADR 18, `docs/adr/0018-warn-about-illegal-teams.md`: "Context" and "Consequences"). A data bump that brings a new mod therefore can't merge on its own: the mapping below must change in the same PR, or every Team in the old Regulation would be judged against the new rules.
- The notice: the test "lists every Champions mod @pkmn/mods ships" in `packages/core/test/calendar.test.ts` fails when `@pkmn/mods` ships a Champions mod (`champions*`) that `ChampionsMod` doesn't list, and its message points at this page. It arrived with [DEV-374](https://linear.app/mendpara/issue/DEV-374) in PR #609 (`jobanmendpara/myvgc@f438333`).
  - (Added 2026-12-02, [DEV-464](https://linear.app/mendpara/issue/DEV-464): that test misses a new Regulation that arrives in `champions` without a new mod for the outgoing one, which is what Showdown did for M-D on 2026-12-02 ("Implement Champions v1.3.0 data": M-C's formats run on `champions` too, marked `// TODO: Change to old mod`). A second test, "holds the data of the Regulation REGULATION_MODS maps to champions", in the same file, looks for markers each Regulation brought into `champions` (for M-D: Heatran, Assault Vest and Magma Storm, all `Past` in M-C's data) and fails when the data holds a different Regulation from the one `REGULATION_MODS` maps to `champions`. Its `BROUGHT_IN` table gains a row for each new Regulation, picked from what it adds.)
- From 2026-11-30 to 2026-12-02 the dates needed a release too (ADR 16, `docs/adr/0016-season-and-regulation-calendar-in-core.md`). (Superseded 2026-12-02, DEV-442 and DEV-444: ADR 39 moved the dates into the database, and only the mod needs code.)

## The worked example

- MyVGC has not been through a Regulation change with a new mod yet. Both mods it uses, `champions` (M-C) and `championsregmb` (M-B), were already in `@pkmn/mods` 0.10.13 when legality was added on 2026-11-05: DEV-53 (`jobanmendpara/myvgc@4ca3782`) added `REGULATION_MODS`, `modDexes` and the `championsregmb` import, and DEV-54 (`jobanmendpara/myvgc@13bcf87`) added learnsets, with M-B's mod inheriting M-C's. Those two commits, among those `git log -S championsregmb` lists, are the closest thing to a worked example: they show every place a second mod had to be wired in. (Superseded 2026-12-04, DEV-430: M-D is a Regulation change with a mod of its own to find, and "The M-D change" below is its worked example.)
- M-D's dates arrived before its mod: migration `0019_regulation_m_d.sql` and then the seed in `0020_calendar.sql` give it 2026-12-02 to 2027-03-02, and `REGULATION_MODS` maps it to `null` until @pkmn ships its data ([DEV-430](https://linear.app/mendpara/issue/DEV-430)). Per DEV-363, `@pkmn/mods` 0.11.0 (published 2026-11-09) still ships only `champions` and `championsregmb`. (Superseded 2026-12-04, DEV-430: `REGULATION_MODS` maps M-D to `champions` and M-C to `championsregmc`, not to `null`, see "The M-D change" below and the line under "Why the mod is still a human PR".)

## The M-D change

From 2026-12-04 ([DEV-430](https://linear.app/mendpara/issue/DEV-430)), the first Regulation change with a mod of its own to find. It replaces what the entries above say is current.

- **The outgoing Regulation stays checked.** `FROZEN_MODS` (`packages/core/scripts/showdown-data.ts`) holds a mod under MyVGC's name for it, with the commit and the Showdown mod its data is read from: `championsregmc` is Showdown's `champions` at `a78551b0`. The next time Showdown folds a Regulation into `champions`, do the same: rename `champions.json` to the outgoing mod's name (`git mv`, and its key in `commits.json`), add the `FROZEN_MODS` entry, then extract at the pinned commit.
  - (Superseded in part 2026-12-11, #749: `FROZEN_MODS` and `pinnedCommit` are now in `packages/core/src/showdown-commits.ts`, so the Admin page's Game data section uses the same rule for what is frozen.)
- **When Showdown gives a frozen Regulation its own mod**, and it has the name we used, the test "keeps no frozen copy under a name Showdown now has" fails the Data bump: remove the `FROZEN_MODS` entry and the JSON, and extract again. Under another name, "lists every Champions mod Showdown has" fails instead.
- **A species' only ability is always in the data**, whatever Showdown marks. Showdown marks Special Order, the Tatsugiri Megas' ability, `Future`; its validator never looks, since it judges a Mega by its base form.
- **Legality rules did not change for M-D.** At Showdown `992df22b`, VGC 2026 Reg M-D uses Flat Rules with no extra bans: Mythical and Restricted Legendary stay banned, with Species Clause and Item Clause.

## Dates

- [ ] Find the dates and sources: the official announcement for the new Regulation's start (and the previous one's end, if it changed). Add them to `docs/research/pokemon-champions-data.md`.
- [ ] **On an install**: its Admin enters them on the Admin page (ADR 38, ADR 39): the new Regulation's name and start, and the outgoing one's end if announced. A new Season (after Worlds) is entered the same way. Rules for what an Admin may enter, such as no overlapping periods, are in [DEV-433](https://linear.app/mendpara/issue/DEV-433)'s resolution. Every User's device picks the change up the next time the web app opens, regains focus or comes back online.
  - (Added 2026-12-02, [DEV-448](https://linear.app/mendpara/issue/DEV-448): the page is `/admin`, reached from "Admin" in the Account menu, which shows to an Admin or the Superadmin, online only. It saves through `POST`, `PUT` and `DELETE` on `/api/admin/regulations[/:name]` and `/api/admin/seasons[/:id]` (DEV-447, `apps/api/src/routes/calendar-admin.ts`), behind `requireAdmin`. A 400 or 409 names the field at fault, shown next to it; deleting a Regulation in use is refused with the counts, such as "Used by 3 Teams and 1 Tournament.". A Regulation no release maps shows "Not checked" there; the badge clears once a release maps its name to a mod in `REGULATION_MODS` (see [The mod](#the-mod)), since `/api/calendar` reports `checked` from that map.)
- [ ] **In a release** (optional; for self-hosters who never open the Admin page): ship a hand-written data migration in `apps/api/drizzle` (`pnpm --filter @myvgc/api exec drizzle-kit generate --custom --name <name>` makes the empty file and its journal entry). Copy the shape of the seed in `0020_calendar.sql`: `INSERT … ON CONFLICT DO NOTHING` for the new Regulation or Season, and `UPDATE … SET "end" = … WHERE "end" IS NULL` for an end that was missing. It only fills blanks: **the Admin always wins**. A value the Admin entered is never overwritten, and an entry the Admin deleted stays deleted, since a migration runs once. `apps/api/drizzle/*` is a risky path, so the PR waits for the `approved` label.
- [ ] Nothing else follows the dates by hand. New Teams and Tournaments default to the Regulation in force on their date: the API through `currentRegulation()` and `regulationOn()`, the web app through the calendar it last fetched (`useCurrentRegulation`, `lib/tournament-form.ts`). The pickers, the Grouped List style's order, the dashboard's "(current)" and Seasons, and the Age Division look-ups all read the fetched calendar.

## The mod

Do these in one PR with the data bump that brings the new mod. A Regulation's name is its key, so the name in code must match the one on the calendar exactly; an Admin can rename a Regulation to match (DEV-433).

A Regulation's mod is wired in by these steps, as of 2026-12-03 (DEV-480, `jobanmendpara/myvgc@c143cee`). The @pkmn steps they replace are under [Steps that no longer apply](#steps-that-no-longer-apply).

- [ ] Find the new mod in `packages/core/data/showdown/mods.json`. Mapping the new Regulation to `champions` means removing its entry from `FROZEN_MODS` and giving the outgoing Regulation's data another home: a mod of its own that Showdown has, frozen if need be.
  - (Superseded 2026-12-04, DEV-430: `champions` isn't frozen now, and a frozen copy needs no mod of Showdown's own. See [The M-D change](#the-m-d-change).)
- [ ] `packages/core/src/calendar.ts`: add the outgoing Regulation's mod to the `ChampionsMod` union, and in `REGULATION_MODS` point the outgoing Regulation at it and the new Regulation at `champions`. `champions` always holds the latest Regulation. An install whose Admin already added the new Regulation starts checking its Teams on upgrade.
  - (Added 2026-12-02, [DEV-464](https://linear.app/mendpara/issue/DEV-464): if the bump brings no mod for the outgoing Regulation, map the outgoing Regulation to `null` (its Teams show "Not checked") until @pkmn ships one. Never leave it on `champions`, which then holds the new Regulation's rules.)
  - (Superseded in part 2026-12-03, DEV-480, `jobanmendpara/myvgc@c143cee`: there is no @pkmn release to wait for. Keep the outgoing Regulation on `null` until Showdown gives it a mod, or its data is frozen from a commit where it was right (ADR 41).)
- [ ] Run `pnpm --filter @myvgc/core showdown:extract <full commit hash>`. It extracts each mod in `REGULATION_MODS`, so change `calendar.ts` first.
- [ ] `packages/core/src/champions.ts`: import the new mod's JSON and add it to `showdownSets` after `champions`. Name look-ups search in that order, latest first. Learnsets need no wiring: each set holds its own.
- [ ] The Pokédex reads `modDexes.champions` only (`packages/core/src/pokedex-data.ts`), so it shows the new Regulation's data with no change. The Teamsheet writer looks species up across all of `modDexes` (`teamsheet-writer.ts`), so it picks the new mod up too.

### Legality rules

- [ ] `packages/core/src/legality.ts`: `BANNED_TAGS` (Mythical, Restricted Legendary) is hard-coded, not read from each mod (ADR 18). Compare the new Regulation's rules (Showdown's `data/mods/champions/rulesets.ts` and the format in `formats.ts`) with it, and with Species Clause and Item Clause. If a rule changed, the change needs a per-Regulation rule and an amendment to `docs/adr/0018-warn-about-illegal-teams.md`; ADRs are a risky path, so that PR waits for the `approved` label.
- [ ] Look at what the new Regulation adds and drops (new species, Megas, items, moves) and pick one of each for the tests below.

### The Official Team List PDF

- [ ] ADR 18 (`docs/adr/0018-bundle-official-team-list-pdf.md`, "Watch for reissues") asks for this at the start of each Regulation: download the PDF from the official URL in that ADR and compare its SHA-256 (`shasum -a 256`) with `TEAM_LIST_SHA256` in `packages/core/src/teamsheet-writer.ts`.
- [ ] If it changed, it is its own piece of work, not part of this PR: the new file replaces `apps/api/assets/team-list/play-pokemon-vg-team-list.pdf`, the hash moves, and the form field rectangles (ADR 25, `docs/adr/0025-teamsheet-export-fills-form-fields.md`) must be measured again. File an issue for it.

### Tests that name Regulations

Tests build their own `Calendar` (`packages/core/test/calendar-fixture.ts`) or use the seeded one, so a new date alone breaks none of them. These name Regulations or depend on today's date:

- [ ] `packages/core/test/legality.test.ts`: the `REGULATION_MODS` `toEqual` lists every mapping. Add cases that judge the same Team in the old and new Regulation: something the new one drops is still legal in the old one, and something it adds is illegal in the old one. Most other cases judge against M-C; once M-C has its own mod, check they still say what they mean.
- [ ] `apps/api/test/team-legality.test.ts`: the "judged against the Tournament's Regulation" cases use M-B and M-C; add one across the new boundary.
- [ ] `apps/api/test/dashboard.test.ts` and `apps/api/test/preview-seed.test.ts` read the current Regulation from `/api/calendar`; check the seed's Teams (`apps/api/scripts/preview-seed.ts`) stay legal once they are judged against the new Regulation.
- [ ] The unknown-Champions-mod test passes once `ChampionsMod` lists the new mod.
- [ ] `e2e/tests/smoke.spec.ts` (CI runs it on every PR) reads the new Team's Regulation from `/api/calendar`; check the strings that name M-C on purpose, and that its Incineroar builds (Levitate, Psychic) still break the new rules for the same reasons.
- [ ] Run `pnpm typecheck`, `pnpm lint` and `pnpm test`.

### By hand in `pnpm preview`

`pnpm preview` seeds a Team and a Tournament in today's Regulation (see [preview](preview.md)).

- [ ] A Team with a species the new Regulation drops: legal in the old Regulation, "Illegal in <new>" in the new one, with the problem next to that Pokémon build.
- [ ] A Team in the new Regulation no longer says "MyVGC has no rules for <new>".
- [ ] Pokédex: a species or move the new Regulation changes shows its new data.
- [ ] Teamsheet export of a Team still downloads.

### Ship it

- [ ] Ship per [shipping flow](shipping-flow.md). Every merge releases the next patch version by itself, a data bump included (ADR 43, from #855 on 2026-12-12; ADR 34 from DEV-378 on 2026-11-30 did so for a data bump only).
  - (Added 2026-12-03, DEV-480, `jobanmendpara/myvgc@c143cee`: the release workflow still watches the removed @pkmn pins, so until [DEV-481](https://linear.app/mendpara/issue/DEV-481) a data bump is released by pushing a tag.)
  - (Superseded 2026-12-04, DEV-481, `jobanmendpara/myvgc@32a36ae`: the release workflow watches the pinned Showdown commit, so merging a data bump releases it.)

## Steps that no longer apply

The 2026-11-30 checklist's steps for the calendar and the database, kept as history.

- **Before you start: decide the order.** If the dates are known before @pkmn ships the mod, the calendar can ship first with the new Regulation mapped to `null`, and the mod follows in the bump PR.
  - (Superseded 2026-12-02, DEV-442 and DEV-444: the dates never wait for a release, so there is no order to decide. Map the new Regulation to `null` only if a fill-blanks migration ships before its mod.)
- **`packages/core/src/team.ts`: add the Regulation to `REGULATIONS`** (oldest first). Every Zod schema that takes a Regulation and every web picker read this list.
  - (Superseded 2026-12-02, DEV-442: `REGULATIONS` is gone. `Regulation` is a string, the schemas check only its shape, and the API checks it against the install's calendar. DEV-444: the web pickers read `/api/calendar`, plus the record's own Regulation if the calendar lacks it.)
- **`packages/core/src/team.ts`: move `DEFAULT_REGULATION` to the new one**, since a new Team's Regulation came from `BLANK_TEAM_FIELDS`.
  - (Superseded 2026-12-02, DEV-443: `DEFAULT_REGULATION` is gone and `BLANK_TEAM_FIELDS` has no Regulation. The API fills in `currentRegulation(calendar, today())` when none is sent. DEV-444: the web app works the current Regulation out on the device from the calendar it last fetched.)
- **`packages/core/src/calendar.ts`: add the period to `REGULATION_PERIODS`, and a new Season to `SEASONS`.**
  - (Superseded 2026-12-02, DEV-442: both are gone; the dates live in the `regulation` and `season` tables. For a few hours the web app's pickers and offline defaults read `BUNDLED_CALENDAR`. Superseded again 2026-12-02, DEV-444: `BUNDLED_CALENDAR` is gone too, and the web app reads only `/api/calendar`.)
- **The database: run `pnpm --filter @myvgc/api db:generate`** for an `ALTER TYPE "public"."regulation" ADD VALUE '<new>'` migration, and don't move the column default in the same release, since Postgres refuses a new enum value used in the transaction that added it (checked on 2026-11-30 with PGlite).
  - (Superseded 2026-11-30: [DEV-391](https://linear.app/mendpara/issue/DEV-391) dropped the default in migration `0018_team_regulation_no_default.sql`.)
  - (Superseded 2026-12-02, DEV-442: migration `0020_calendar.sql` dropped the `regulation` enum; the columns are `text` with a foreign key to the `regulation` table. A release that ships dates writes a fill-blanks data migration instead; see [Dates](#dates).)
- **`packages/core/test/calendar.test.ts` and `apps/api/test/dashboard.test.ts`** needed the new Regulation's dates, since they read the shipped calendar or today's date.
  - (Superseded 2026-12-02, DEV-442 and DEV-443: tests build their own `Calendar` or read `/api/calendar`.)
- **By hand: the pickers, Tournament defaults, Grouped style and dashboard filter** list and follow the new Regulation.
  - (Superseded 2026-12-02, DEV-444: they read the fetched calendar, so an Admin's entry shows there with no release.)
- **The @pkmn mod steps.** (Superseded 2026-12-03, DEV-480: the data is extracted from Showdown.)
  - Find the new mod: read the `exports` of `node_modules/@pkmn/mods/package.json` (it can't be `require`d; read the file) for a new `./champions*` entry, and `build/<mod>/index.d.ts` for what it exports. Showdown names older Regulations' mods `championsreg<letters>`, as `championsregmb` for M-B, so expect the outgoing Regulation's mod to be something like `championsregmc`.
  - `packages/core/src/champions.ts`: import the new mod (`import * as championsRegMcMod from '@pkmn/mods/championsregmc'`, say) and add it to `modDexes` after `champions`. Name look-ups search `modDexes` in order, latest first, so the order matters.
  - `packages/core/src/champions.ts`: add it to `modLearnsets` as `[itsOwnMod.Learnsets, latestLearnsets]`. An older mod holds only the learnsets it changes. Check its `Scripts.inherit`: as of 0.10.13 `championsregmb` inherits from `champions`. If @pkmn chains them (an older mod inheriting from the next older one), the older entries need the whole chain, not just `latestLearnsets`.
  - `packages/core/src/pkmn-mods.d.ts`: add a `declare module '@pkmn/mods/<mod>'` block listing the exports in its `build/<mod>/index.d.ts`. `@pkmn/mods`'s `exports` doesn't point at its own types, so TypeScript can't find them otherwise.

Related: [shipping flow](shipping-flow.md), [preview](preview.md), [patch day](patch-day.md), [2026-12-12 chief-of-staff round](chief-round-2026-12-12.md).
