# Could one game data source, chosen on the Admin page, serve every feature?

Researched 2026-12-03 for MyVGC (DEV-470, part of the map DEV-465 "How MyVGC sources Champions game data", question 7).

## How this was researched (read first)

Primary sources:

- **This repository** at `origin/main` `f6c269c` (2026-12-03): `packages/core/src/champions.ts`, `data-version.ts`, `calendar.ts`, `legality.ts`, `pokedex-data.ts`, `sprites.ts`, `icons.ts`, `seen-team.ts`, `build.ts`, `paste.ts`; `apps/api/src/app.ts`, `team-reader.ts`, `db/team-schema.ts`, `routes/admin.ts`; `apps/web/app/lib/device-copy.ts`, `device-names.ts`, `pages/admin.vue`; `.github/workflows/auto-release.yml`, `renovate.json`; ADRs 2, 12, 14, 17, 24, 29, 32, 34, 38 and 39; `CONTEXT.md`.
- **Earlier research on branches**: `research/pokedex-data-sources` (DEV-262), and `docs/research/sprite-sources.md` and `pokemon-champions-data.md` on `main`.
- **Pokémon Showdown**: `smogon/pokemon-showdown` `master` read on 2026-12-03 (`config/formats.ts`, `data/pokedex.ts`, the list of `data/mods`).
- **npm registry** metadata for `@pkmn/mods` (read 2026-12-03).
- **PokeAPI**: the live REST API (`/api/v2/version-group/champions`, `/pokedex/champions`, `/pokemon/incineroar`, `/pokemon/heatran-mega`, `/pokemon-species/heatran`, `/move/fake-out`), and the GitHub repos `PokeAPI/pokeapi` (commits and PR #1740) and `PokeAPI/sprites` (commits and the Champions icons folder), all read on 2026-12-03.
- **Other self-hosted apps**: Immich's server source (`server/src/repositories/map.repository.ts`, `main`), Audiobookshelf's book scanner guide, Jellyfin's metadata page.

Not read: the PokeAPI docs page itself (it returned 404 to this session); its fair-use rule is quoted from search snippets of it and marked **[snippet]**. Serebii, Bulbapedia and datamines weren't re-read: DEV-262 and ADR 32 already rule them out on terms. Claims are **[verified]** (read in the source), **[inferred]** (follows from verified facts) or **[snippet]**.

## Summary

- **No single source serves every feature. [verified]** The features split between two sources that don't overlap:
  - **Showdown's data (`@pkmn/dex` and `@pkmn/mods`) is the only source** for per-Regulation legality (a mod per Regulation and Showdown's `Restricted Legendary` / `Sub-Legendary` tags), Showdown IDs and names for pastes (ADR 14), Champions-aware descriptions, and Champions' numbers after a Balance patch.
  - **PokeAPI is the only source** of Sprites, Item icons and Type icons that MyVGC accepts (ADRs 29 and 32: Showdown lacks 11 Megas' Sprites, and its later art carries a "contact us first" request).
  - PokeAPI has no Champions move or item text, no Champions numbers (Fake Out shows PP 10 and no Champions entry), one cumulative `champions` Pokédex with no split by Regulation, and `is_legendary` where Showdown has `Sub-Legendary` (Heatran: legendary in PokeAPI, `Sub-Legendary` in Showdown, and legal in M-D). Choosing PokeAPI alone would break legality, paste reading and writing, the Pokédex text, and every saved Pokémon build.
- **"One source throughout the app" is already almost true for game data, and isn't for pictures.** Every game-data read in the app goes through one file, `packages/core/src/champions.ts`, the only file that imports `@pkmn`. Pictures are committed files from PokeAPI, keyed by Showdown ID through tables MyVGC keeps. Nothing chooses a source at runtime today.
- **What a runtime switch would have to control**: where `packages/core` gets its data. Today it's an `import` resolved when the image is built. A switch means core takes the data as an argument (as it already takes the `Calendar`, ADR 39), and the API loads it at start-up or per request from the database or a fetched file. Core stays free of I/O only if the loading lives in `apps/api`. About 48 uses in eight core files (`check-pokemon.ts`, `legality.ts`, `names.ts`, `paste.ts`, `pokedex-data.ts`, `read-build.ts`, `seen-team.ts`, `teamsheet-writer.ts`) would change, because they read module-level `dex` objects.
- **The costs are concrete, and most of them hurt**:
  - **IDs and saved Teams**: saved builds hold Showdown IDs (`/^[a-z0-9]+$/`, a `jsonb` column). PokeAPI slugs (`rotom-wash`, `basculegion-female`) fail that schema. A source with other IDs needs a translation table for every species, move, item and ability. Sprite tables already show that about 25 of 392 species rows need writing by hand.
  - **Device cache**: the web app compares a device's copy with the Data version it was *built* with (`DATA_VERSION` from `@myvgc/core/schema`). A switch made at runtime doesn't change that constant, so devices keep stale names and Pokédex copies for up to a day. The Data version would have to come from the server.
  - **Release (ADR 34)**: the auto-release workflow and Renovate key on the `@pkmn` versions in `packages/core/package.json`. Data that changes without a release passes none of the required checks.
  - **Image reader (ADR 24)**: names are matched through Showdown's aliases. A different source changes the matching with no change to the reader's instructions, so `pnpm accuracy` would be needed per source, and a switch at runtime goes around it.
  - **Self-hosters (ADR 2)**: an install with no internet access works today. A fetching setting would make some installs depend on a third party.
- **Closest workable alternatives**, best first:
  1. **No source picker; an Admin "data freshness" view** that shows the running Data version and what upstream has. Cheap, honest, and it builds on ADR 34.
  2. **A database overlay the Admin can fill**: Balance corrections (ADR 36) moved from code into a table, as ADR 39 moved the calendar, so an Admin can set a patched number on day 1 without a release. The base data stays Showdown's, built into the image.
  3. **An Admin "fetch newer Showdown data" action** that pulls a pinned-schema snapshot of Showdown's Champions data into the database, imported the way Immich imports bundled geodata on start-up. Same IDs and shape, newer content. It costs the most and bypasses the required checks unless the import runs core's data tests itself.
  A picker between *different* sources (Showdown vs PokeAPI) isn't workable without a translation layer bigger than the feature.

---

## 1. What each feature needs from game data

Every read below goes through `packages/core/src/champions.ts`, the only source file that imports `@pkmn/dex` and `@pkmn/mods` (lines 4–6). `data-version.ts` reads their versions from `packages/core/package.json`. **[verified]**

| Feature | Data it needs | Where it reads it today |
|---|---|---|
| Names list (`GET /api/names`), pickers | Names by Showdown ID; each species' abilities, base stats (with Balance corrections) and types; each move's type, power and accuracy | `championsNames()` in `champions.ts`; served by `apps/api/src/app.ts:122` |
| Pokédex, detail tooltips (`GET /api/pokedex`) | Descriptions, PP, category, priority, target, contact, weight, ability slots, forms, Mega Stones, learnsets | `championsPokedex()` in `pokedex-data.ts`, reading `modDexes.champions` (line 23), plus MyVGC's text corrections (DEV-262) |
| Paste reading and writing | Showdown display names and aliases, Showdown IDs (ADR 14) | `champions.species/item/ability/move/nature` in `champions.ts`, used by `paste.ts` |
| Saving a Team (form or paste) | "Is this name in any Champions Regulation?" (ADR 14) | `champions.*` look-ups across every mod (`inAnyMod`) |
| Legality warnings (ADR 18) | Per Regulation: species tags (`Mythical`, `Restricted Legendary`), `isNonstandard`, abilities, learnsets | `judgeTeam` in `legality.ts`, via `REGULATION_MODS` → `modDexes[mod]` and `learnsetOf` |
| Image reader (ADR 24) | Matching read text to Showdown IDs, gender forms, base stats to work Stat Points backwards | `seen-team.ts` through `champions.species` etc. `seenTeamSchema` itself holds strings, not data |
| Teamsheet export | Display names from IDs | `displayName()` |
| Sprites, Item icons, Type icons | Picture files keyed by Showdown ID | Committed WebP files in `apps/web/public/{sprites,item-icons,type-icons}`, made by `pnpm sprites:update` from PokeAPI at a pinned commit (`sprites.ts`, `icons.ts`) |
| Device cache | A Data version to key copies by | `DATA_VERSION` (`data-version.ts`), compared in `apps/web/app/lib/device-copy.ts` |

## 2. What each candidate source covers

| Need | Showdown / `@pkmn` | PokeAPI | Serebii, Bulbapedia, datamines |
|---|---|---|---|
| Species, forms, Megas in Champions | Yes, marked by `isNonstandard` per mod **[verified]** | Yes: one `champions` Pokédex, 254 species as of 2026-12-03, M-D's added on 2026-12-02 (PR #1740) **[verified]** | Yes, but terms rule them out (DEV-262, ADR 32) |
| Legality per Regulation | Yes: a mod per Regulation (`champions`, `championsregmb`) and formats such as `[Gen 9 Champions] VGC 2026 Reg M-D` **[verified]**. But M-C and M-D share `champions` today (DEV-464) | **No.** One version group (`champions`, id 32), one Pokédex, no Regulation concept **[verified]** | Prose only |
| Restricted / Sub-Legendary tags | `tags: ["Sub-Legendary"]` on Heatran **[verified]** | Only `is_legendary` / `is_mythical`. Heatran is `is_legendary: true` **[verified]**, so a rule built on it would ban a Pokémon M-D allows **[inferred]** | — |
| Learnsets | Champions learnsets, 258 species, one method (`9M`) (DEV-262) | Champions learnsets with method `train` (Incineroar has them) **[verified]**. M-D's weren't added with its species (PR #1740: "doesn't add or update any learnsets") **[verified]** | — |
| Numbers after a Balance patch | Yes, once Showdown and then @pkmn publish (ADR 34, 36) | **No.** `fake-out`: PP 10, empty `past_values`, no Champions entry **[verified]** | Serebii's pages, not reusable |
| Move, item, ability descriptions | Champions overrides for 17 moves, 2 abilities, 1 item; about 15 stale (DEV-262) | **No Champions text.** Fake Out's English text goes up to `legends-za` **[verified]** | Not reusable |
| Showdown IDs and paste names | Native (ADR 14) | No: slugs with hyphens (`rotom-wash`, `heatran-mega`) and numeric IDs (`10311`) **[verified]** | No |
| Sprites | `gen5` lacks 11 Megas; later art asks to be contacted first (ADR 29) | Champions icons, 453 files in the folder, every Champions species and form (ADR 29) **[verified]** | Terms rule them out |
| Item icons, Type icons | Item sheet has community art (ADR 32) | All 166 held items; Type icons in `types/generation-ix/champions/small/` (ADR 32) | Terms rule them out |
| Licence | MIT | BSD-3-Clause code, CC0 sprites repo, with a fair-use rule to cache locally **[snippet]** | Non-commercial or all rights reserved |

**Data only one source has** (the answer to the ticket's first bullet):

- **Only Showdown**: legality per Regulation; Restricted-Legendary tags; Showdown IDs and paste names; Champions descriptions; Champions numbers after a Balance patch.
- **Only PokeAPI** (of the sources MyVGC may use): Sprites for every Champions form, Item icons for every held item, Champions Type icons.

So no single source covers all features. **[inferred]**

## 3. What a runtime switch would have to control

### 3.1 Today: built in, chosen at build time

- `champions.ts` builds `Dex.mod('champions', championsMod)` and `Dex.mod('championsregmb', …)` at module load from static imports (lines 21–27). `pokedex-data.ts` reads `modDexes.champions`, and `legality.ts` reads `modDexes[mod]`. **[verified]**
- `REGULATION_MODS` in `calendar.ts` maps a Regulation's name to a mod in code. ADR 39 kept "rules in code, keyed by name" while it moved the dates to the database. **[verified]**
- `/api/names` and `/api/pokedex` call `championsNames()` and `championsPokedex()`, each memoized for the life of the process. **[verified]**
- The image carries the data. Nothing is fetched at runtime (ADR 12, 34), and Sprites are never fetched either (ADR 29). **[verified]**

### 3.2 What a switch would need

1. **Data as an argument to core.** Core would take a `GameData` value (the mods' species, moves, items, abilities, learnsets and text) the way it takes `Calendar` (ADR 39, "Core takes a `Calendar` value"). `champions`, `modDexes`, `learnsetOf`, `championsNames`, `championsPokedex`, `judgeTeam`, `readSeenTeam` and the paste reader would all take it. `@pkmn/dex`'s `Dex.mod(id, modData)` already builds from a plain data object, so core could keep using `@pkmn/dex` with data that isn't imported. **[inferred]** from `champions.ts` lines 21–27.
2. **Loading lives in `apps/api`**, which keeps core free of I/O. The API would load the chosen data from:
   - **the database** (a table holding a snapshot, as ADR 39 does for the calendar), or
   - **a file in a volume** fetched by an Admin action, or
   - **the network** at start-up (Showdown's `data/` on GitHub, PokeAPI's REST API or CSVs).
   ADR 39's per-request lazy loading suits two small tables. About 900 KB gzipped of game data (CLAUDE.md) would instead be loaded once and swapped when the Admin changes it, which brings in cache invalidation across containers during a deploy. ADR 39 avoided that problem on purpose ("no cache between requests, so … containers running side by side during a deploy can't disagree"). **[inferred]**
3. **An Admin route and control**: a setting behind `requireAdmin` (ADR 38), in a new section of `apps/web/app/pages/admin.vue` next to Regulations and Seasons. ADR 38 says the Admin role means "may change the install's calendar … and nothing more", so a data-source setting widens the role and needs a new ADR. **[verified]** for the wording; the consequence is **[inferred]**.
4. **The Data version from the server**: see §4.2.

## 4. Consequences, one by one

### 4.1 Data shape, IDs and saved Teams

- A Pokémon build is stored in `team.pokemon` (`jsonb`, `db/team-schema.ts`) as Showdown IDs, checked by `showdownId = z.string().regex(/^[a-z0-9]+$/)` in `build.ts`. Team snapshots, Opponents' Teams and the Data export (ADR 23) carry the same IDs. **[verified]**
- **Switching to a source with other IDs** (PokeAPI's `rotom-wash`, `basculegion-female`, `fake-out`) would:
  - make every saved build fail the schema, or need a migration rewriting every ID, and back again on a switch back;
  - or need a translation table per kind. The Sprite table (ADR 29) shows what that costs: about 392 species rows, about 25 written by hand (`meowstic-male-mega`, `tauros-paldea-combat-breed`, `maushold-family-of-four`…), and Alcremie's sweets don't map at all because Showdown doesn't record them.
- **Picture file names** are Showdown IDs (`apps/web/public/sprites/<showdown-id>.webp`, ADR 29 and 32). The web app builds the URL from the stored ID with no table. Another ID scheme breaks every picture unless they are renamed too. **[verified]**
- **Switching between two builds of Showdown's data** (an older and a newer snapshot) keeps the IDs. Builds stay valid. At worst a name dropped from the data shows as its ID (`displayName` falls back to it) and gets a legality problem, which ADR 18 treats as a warning, never a rejection. **[verified]** from `champions.ts` and `legality.ts`.

### 4.2 Device cache and Data version (ADR 17)

- `DATA_VERSION` is computed at build time from `packages/core/package.json`'s `@pkmn` pins plus the Balance corrections' hash. The web app imports it from `@myvgc/core/schema`, so the constant is baked into the web bundle. **[verified]**
- `device-copy.ts`: a copy counts as fresh while `copy.dataVersion === DATA_VERSION` and it is under a day old (`DAY`). **[verified]**
- So **a switch at runtime never changes the web bundle's `DATA_VERSION`**. Devices keep their old names list and Pokédex for up to 24 hours, and pickers and tooltips disagree with the server's checks in that time. **[inferred]**
- A fix: the server reports the data version it serves (a field in `/api/names` and `/api/pokedex`, or a header) and the device compares with that. `DATA_VERSION` would also have to come from what the API loaded, not from `package.json`. **[inferred]**
- If the shape differs between sources, the device copies' storage keys (`myvgc-names-v4`) would also need bumping, which drops every device's copy. **[verified]** that the key carries the shape version.

### 4.3 Legality and Regulations

- Legality needs a Regulation → rules mapping. Only Showdown has rules per Regulation (§2). With PokeAPI chosen, every Regulation would show "Not checked", as `modOf` returning `null` does now. Rebuilding Flat Rules from `is_legendary` would wrongly ban Heatran in M-D. **[verified]** for the data, **[inferred]** for the result.
- Even Showdown is uneven: today M-C and M-D share the `champions` mod, M-D's VGC formats point at `mod: 'champions'`, and `REGULATION_MODS` maps M-D to `null` until @pkmn ships its data (DEV-430, DEV-464). A source picker wouldn't fix that; it's a property of the data. **[verified]**
- ADR 39 lets an Admin add a Regulation before a release maps it. A data-source setting would add a second Admin input that decides whether Teams get checked. **[inferred]**

### 4.4 The image reader (ADR 24, `pnpm accuracy`)

- `seenTeamSchema` holds strings and enums of fields, not game data. The reader's instructions name no species. **[verified]** (`team-reader.ts`, `seen-team.ts`)
- But the draft the reader makes depends on the data: `readSeenTeam` matches the text read through `champions.species/item/move/ability` (which follow Showdown's aliases), chooses gender forms (`withGenderForm`) and works Stat Points backwards from base stats. **[verified]**
- ADR 24's rule names four triggers (instructions, `seenTeamSchema`, default model, image shrinking). A data source isn't one of them, but `pnpm accuracy` compares each fixture's draft exactly, so a different source can change results with none of the four touched. The map's Notes already flag "whether the route touches the image reader's data". **[inferred]**
- A runtime switch goes around the rule completely: the maintainer can't run `pnpm accuracy` before and after an Admin's click on a self-hosted install. Each selectable source would need its own accuracy run when it is added, and every snapshot an Admin can fetch would need one too. **[inferred]**

### 4.5 Release and deploy (ADR 34)

- Renovate bumps `@pkmn/dex` and `@pkmn/mods` together. GitHub merges the PR on `check`, `smoke / smoke` and `risky-change-gate`. `auto-release.yml` compares `@pkmn` versions in `packages/core/package.json` before and after the push and tags a patch release. **[verified]**
- Those checks are the guard ADR 34 relies on: "The guard is the tests in `packages/core` and the smoke test, not a review" (stale move descriptions, unknown Champions mod, a mod holding another Regulation's data, a Sprite or Item icon missing for a species or item). **[verified]**
- Data chosen or fetched at runtime never passes through those checks. A bad snapshot reaches Users with no test run, unless the API runs the same checks at import time and refuses data that fails them. **[inferred]**
- Sprites and Item icons are committed files (ADR 29, 32). A newer data snapshot with a new form or item shows a gap until a release adds the file. That's the same as today, but it can no longer be caught by the failing test before Users see it. **[verified]** for today's test; the rest is **[inferred]**.

### 4.6 Self-hosters (ADR 2)

- Today the image carries the data and every picture. "A self-hosted install with no internet access has every one" (ADR 29). **[verified]**
- A setting that fetches data at runtime needs outbound access to GitHub, npm or PokeAPI. PokeAPI's fair-use rule asks clients to "locally cache resources whenever you request them" and threatens a permanent IP ban for breaking it **[snippet]**. Pulling a whole Pokédex per install fits that only with a local copy. **[inferred]**
- Each install would hold its own data version. A Data export already fails between installs whose calendars differ (ADR 39). Installs on different sources or snapshots could also disagree on which names exist, which is where ADR 14's "a name the Champions data doesn't recognize" rejection would start to fire. **[inferred]**
- The map settled that self-hosters get new data when they pull `:latest` (DEV-363, DEV-465 Notes). An Admin fetch action would change that promise. Some self-hosters may want it, since it frees them from pulling images, but it is a choice the map has to make on purpose. **[inferred]**

## 5. How other self-hosted apps do it

- **Immich (reverse geocoding)**: the GeoNames data ships *in the image*. On start-up, `MapRepository.init()` reads the bundled file's date, compares it with `ReverseGeocodingState.lastUpdate` stored in the database, and imports the data into database tables only when they differ. The admin picks no source; a newer image brings newer data, loaded into the database. **[verified]** (`server/src/repositories/map.repository.ts`, lines 58–76). This is the closest model to MyVGC's ADR 34 plus ADR 39: data in the release, loaded into the database, no runtime fetch.
- **Audiobookshelf (book metadata)**: an admin sets a "default metadata provider" per library, and a metadata priority order across sources. Sources combine field by field: lower-priority sources fill first, and "the second lowest enabled priority" overwrites them. So a higher-ranked source wins each field it supplies. **[verified]** (Audiobookshelf book scanner guide). These are *overlays per field across sources that share an ID* (the book), not a single source chosen.
- **Jellyfin**: ships several metadata providers (TMDb, OMDb, local `.nfo`) and more as plugins. The page read doesn't describe the choosing UI. **[verified]** for what it says.

The pattern: where admins choose sources, the sources describe the same records under a shared key, and they are *layered*, not swapped. Where data must be consistent (Immich's geodata), it ships in the image and is loaded into the database, with no choice. **[inferred]**

## 6. The closest thing that works

Ranked by fit with the ADRs, cheapest first. None of these needs a source picker.

1. **An Admin "game data" panel that only reports.** It shows the running Data version, the `@pkmn` versions, the Balance corrections in force, and, with a fetch to npm, whether a newer `@pkmn` release exists. It needs no change to core. It answers "is my install current?" for self-hosters, who then pull `:latest` (ADR 34's scope). The Data version is already on the server (`DATA_VERSION`).
2. **Balance corrections in the database, editable by an Admin.** Move ADR 36's table from `balance-corrections.ts` into a table, seeded by migrations that only fill blanks, as ADR 39 did for the calendar. Core already takes corrections as an argument (`championsNames(corrections)`, `dataVersionWith(corrections)`). The device cache needs the server-sent Data version from §4.2, because the corrections hash would no longer be known at build time. This gives an Admin a day-1 lever for a Balance patch on their own install, keeps Showdown's IDs and shape, and keeps the image as the base. It widens ADR 38's Admin role, so it needs an ADR.
3. **An Admin action that fetches newer Showdown data into the database.** It pulls a snapshot of Showdown's `data/mods/champions*` (or a newer `@pkmn/mods` tarball) and stores it. The API loads it Immich-style, and core takes it as an argument (§3.2). The IDs stay the same, so saved Teams stay valid. It costs the most:
   - core's data tests run inside the API at import time;
   - a server-sent Data version (§4.2);
   - a policy for the image reader (ADR 24);
   - a fallback to the image's data when a snapshot fails the checks;
   - Sprites and Item icons still arrive only with a release.
   It also departs from ADR 12 ("pinned to a version") and ADR 34, so it needs a new ADR.
4. **A picker between different sources.** Not workable (§2, §4.1, §4.3).

Option 2 sits closest to the map's other questions (an overlay that expires, Question 6). Option 3 is the version of "an Admin action that fetches newer data into the database" from the ticket, and is only worth it if the closing ticket DEV-463 settles on building from Showdown's repository rather than @pkmn's releases, since that is the snapshot such an action would fetch.

## Open questions

- Whether the hosted install should let its Admin set Balance corrections at all, or only the maintainer through a release (ADR 36 is release-only today).
- Whether a server-sent Data version (§4.2) is worth doing on its own. It also helps ADR 39's calendar, which the web app still bundles as `BUNDLED_CALENDAR`.
- PokeAPI's current fair-use wording, read from the docs page itself (only snippets were available here).

## Sources

- MyVGC repository at `f6c269c`: files listed under "How this was researched".
- Showdown formats: https://github.com/smogon/pokemon-showdown/blob/master/config/formats.ts (M-D formats at lines 72–89, `mod: 'champions'`)
- Showdown Heatran tags: https://github.com/smogon/pokemon-showdown/blob/master/data/pokedex.ts
- Showdown mods folder (only `champions` and `championsregmb`): https://github.com/smogon/pokemon-showdown/tree/master/data/mods
- `@pkmn/mods` on npm (latest 0.11.0, 2026-11-09): https://www.npmjs.com/package/@pkmn/mods
- PokeAPI version group: https://pokeapi.co/api/v2/version-group/champions
- PokeAPI Champions Pokédex: https://pokeapi.co/api/v2/pokedex/champions
- PokeAPI Heatran species: https://pokeapi.co/api/v2/pokemon-species/heatran
- PokeAPI Heatran-Mega: https://pokeapi.co/api/v2/pokemon/heatran-mega
- PokeAPI Fake Out: https://pokeapi.co/api/v2/move/fake-out
- PokeAPI Incineroar: https://pokeapi.co/api/v2/pokemon/incineroar
- PokeAPI PR #1740 (M-D species and abilities, no learnsets): https://github.com/PokeAPI/pokeapi/pull/1740
- PokeAPI Champions icons: https://github.com/PokeAPI/sprites/tree/master/sprites/pokemon/versions/generation-ix/champions/icons
- PokeAPI docs (fair use, snippet only): https://pokeapi.co/docs/v2
- Immich map repository: https://github.com/immich-app/immich/blob/main/server/src/repositories/map.repository.ts
- Audiobookshelf book scanner guide: https://www.audiobookshelf.org/guides/book-scanner/
- Jellyfin metadata: https://jellyfin.org/docs/general/server/metadata/
- Earlier research: `research/pokedex-data-sources` (DEV-262); `docs/research/sprite-sources.md`; `docs/research/pokemon-champions-data.md`.
