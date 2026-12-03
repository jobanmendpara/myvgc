# MyVGC's Champions game data: what it uses, where each piece comes from, which features use it

Researched 2026-12-03 for [DEV-466](https://linear.app/mendpara/issue/DEV-466), part of the map [DEV-465](https://linear.app/mendpara/issue/DEV-465) ("How MyVGC sources Champions game data"). It answers the map's questions 1 to 4: the inventory, each dependency's strengths and weaknesses inside MyVGC, today's process end to end with measured times, and the documents behind it.

## Sources

Primary, all read on 2026-12-03:

- **This repo** at `jobanmendpara/myvgc@f6c269c` (`origin/main`): `packages/core/src/{champions,pokedex-data,legality,calendar,balance-corrections,data-version,sprites,icons,stat-alignment,pokemon-type,type-chart,names,check-pokemon,paste,read-build,seen-team,teamsheet,teamsheet-writer}.ts`, `packages/core/scripts/update-sprites.ts`, `packages/core/test/{sprites,icons}.test.ts`, `apps/api/src/{app,team-reader,teamsheet-assets}.ts`, `apps/api/src/routes/*`, `apps/web/app/lib/{device-copy,device-names,sprites}.ts`, `apps/web/nuxt.config.ts`, `renovate.json`, `.github/workflows/{auto-release,release,deploy,risky-change-gate}.yml`. Git history (`git log -- packages/core/package.json`, tags).
- **GitHub Actions runs** (`gh run list` / `gh run view`) for Auto-release and Deploy, 2026-11-30 to 2026-12-03.
- **npm registry**: `npm view @pkmn/mods time`, `dist-tags`, and `exports` per version.
- **GitHub APIs** for `smogon/pokemon-showdown` (commits under `data/mods/champions` and `championsregmb`), `pkmn/ps` (import commits) and `PokeAPI/sprites` (commits and folder listing under `sprites/pokemon/versions/generation-ix/champions/icons`, `sprites/items`).
- **ADRs, wiki pages, research docs** listed in section 5, and Linear issues DEV-364, DEV-430, DEV-463, DEV-464.

Labels: **[code]** checked in code; **[run]** checked in a CI run log; **[api]** checked through npm or GitHub APIs; **[doc]** taken from a repo doc or Linear issue without re-checking; **[inference]** my reading.

## Summary

- **Two upstreams feed everything.** Showdown's Champions data via `@pkmn/dex` + `@pkmn/mods` (npm, exact pin `0.11.0`) supplies every name, species, form, move, item, ability, learnset, base stat, type, description, legality rule and the display names. PokeAPI's `sprites` repo (pinned commit `c0542f7`, downloaded once by `pnpm sprites:update` and committed as WebP) supplies Sprites, Item icons and Type icons. Everything else is **hard-coded in `packages/core`** (Stat Alignments, the 18 types, the type chart, Champions' PP formula, `BANNED_TAGS`, text corrections, Balance corrections, `REGULATION_MODS`) or **committed assets** (the official Team List PDF). Nothing is fetched from an upstream at runtime. [code]
- **Only the API loads Showdown's data** (~900 KB gzipped). The web app gets two derived JSON payloads, `/api/names` (~31 KB gz) and `/api/pokedex` (~78 KB gz), keeps them on the device keyed by `DATA_VERSION`, and fetches Sprites and icons as static files precached by the service worker. [code]
- **The automated path is Renovate → required checks → auto-merge → `auto-release.yml` (tag + GHCR image) → `deploy.yml` (Coolify).** Humans are needed for: a new Regulation's mod mapping, any new species or held item (Sprite / Item icon rows plus a PokeAPI pin bump, because two tests fail otherwise), stale text, Balance corrections, and anything touching the image reader. [code]
- **The deploy step is a no-op today.** On the only automatic release so far (v0.3.1, 2026-12-01), `deploy.yml` logged "COOLIFY_URL, COOLIFY_TOKEN or COOLIFY_APP_UUID is not set, so nothing was deployed." [run]
- **Measured lags.** Showdown has each Regulation within hours to 3 days; @pkmn took 1 to 49 days, and M-D (live 2026-12-02 02:00 UTC) is still not on npm 31+ hours later. PokeAPI's Champions icons lagged ~108 days for M-A/M-B, 1 day for M-C, and have no M-D files yet. MyVGC itself has never yet shipped a Regulation or Balance patch through the pipeline: the one data bump (0.11.0) waited 22 days for a human, and Renovate has opened no bump PR since there's nothing newer on npm. [api][run]
- **A data bump that adds species or held items cannot auto-merge** even when @pkmn publishes: `sprites.test.ts` and `icons.test.ts` fail until rows are added and `pnpm sprites:update` re-run, which needs PokeAPI to have the files. For M-D (24 Pokémon, 4 Megas, new items), that makes PokeAPI a second gate behind @pkmn. [code][inference]

## 1. Inventory

### 1.1 Data dependencies

| # | Piece | What it supplies | Comes from | How it reaches the app | Updated how / by whom |
|---|---|---|---|---|---|
| 1 | **Species and forms** | IDs, names, `isNonstandard` (in-Champions filter), `battleOnly`, `baseSpecies`, `otherFormes`, `requiredItem` (Mega Stone), `tags` (Mythical, Restricted Legendary), `num` (Species Clause), `weightkg` | Showdown `data/pokedex.ts` + `data/mods/champions*/formats-data.ts`, via `@pkmn/dex` 0.11.0 + `@pkmn/mods` 0.11.0 (`champions`, `championsregmb`) | npm, exact pin in `packages/core/package.json`; loaded only in the API's process | Renovate bump, auto-merged on green checks (ADR 34). Upstream: @pkmn maintainer imports Showdown by hand |
| 2 | **Moves** | IDs, names, type, category, base power, accuracy, PP, priority, target, contact flag, secondaries' chances, `noPPBoosts` | same | same | same |
| 3 | **Items** | IDs, names, `isNonstandard`, `megaStone` | same | same | same |
| 4 | **Abilities** | IDs, names; each species' slots `0`, `1`, `H` | same | same | same |
| 5 | **Learnsets** | Per-mod learnsets; an older mod holds only what it changes and inherits from `champions` (`modLearnsets`) | `@pkmn/mods/<mod>` `Learnsets` | same | same; adding a mod is a human PR (`adding-a-regulation.md`) |
| 6 | **Base stats** | Six base stats per species/form | `@pkmn/dex` + mods, overlaid by Balance corrections | same, then in `/api/names` `baseStats` | Renovate; Balance corrections by the maintainer on patch day |
| 7 | **Types** | Each species' types and each move's type, as IDs | `@pkmn` data; the 18 type IDs and names are hard-coded (`pokemon-type.ts`) and `typeId()` throws on any other | `/api/names` `typesBySpecies`, `moveTypes` | Renovate; the 18-type list by hand (never expected to change) |
| 8 | **Type chart** | Effectiveness of each attacking type against each defender | Hard-coded `TYPE_CHART` in `type-chart.ts` (Scarlet/Violet's); a test checks every pair against Showdown's Champions data | Bundled into `@myvgc/core/schema`, so the web app has it | By hand, only if a test fails after a bump |
| 9 | **Descriptions** (`shortDesc`, `desc`) | Move, item and ability text | Showdown `data/text/*.ts` with `champions:` overrides, via `@pkmn`; then `MOVE_CORRECTIONS` (5 moves) and `ABILITY_CORRECTIONS` (7 abilities) in `pokedex-data.ts`; then `trueToNumbers` rewrites a stated chance/accuracy from the data | `/api/pokedex` | Renovate; corrections by hand. `replacing()` throws, failing the bump, when upstream text no longer says the stale sentence |
| 10 | **Champions PP** | The PP the game shows | `championsPp()` formula, hard-coded in `pokedex.ts` (`(min(pp,20)/5+1)×4` unless `noPPBoosts`), over `@pkmn`'s stored PP | `/api/pokedex` | By hand |
| 11 | **Legality rules per Regulation** | Which mod judges which Regulation; banned tags; Species Clause; Item Clause; learnable moves; allowed species/items/abilities | `REGULATION_MODS` in `calendar.ts` (M-A `null`, M-B `championsregmb`, M-C `champions`, M-D `null`); `BANNED_TAGS` and the clauses hard-coded in `legality.ts`; the rest read from the mapped mod | Server only (`judgeTeam` in Team, Tournament and `/teams/check` responses) | Mapping by human PR when a mod appears; tests "lists every Champions mod @pkmn/mods ships" and "holds the data of the Regulation REGULATION_MODS maps to champions" (DEV-464) stop a bump that needs one |
| 12 | **Regulation and Season dates** | Which Regulation is current; Season boundaries | `regulation` and `season` tables per install (ADR 39), seeded by migration `0020_calendar.sql`; Admin edits on `/admin` | `/api/calendar`, cached on device | Admin on each install; optional fill-blanks migration in a release |
| 13 | **Stat Alignments** | The 25 natures: ID, name, raised/lowered stat | Hard-coded `STAT_ALIGNMENTS` (`stat-alignment.ts`); a test keeps it matching `@pkmn` (ADR 14) | Bundled into `@myvgc/core/schema` | By hand (never expected to change) |
| 14 | **Balance corrections** | A patched number (base stat, or move power/accuracy/PP/priority/chance) over `@pkmn`, plus optional text swaps | `BALANCE_CORRECTIONS` in `balance-corrections.ts`, **empty today** | Applied in `/api/names` and `/api/pokedex`; their hash is part of `DATA_VERSION` | Maintainer on patch day (`patch-day.md`); expiry test forces removal in the bump that catches up |
| 15 | **Display names** | Name for each stored Showdown ID | `displayName()` over `@pkmn` across all mods | `nameBuild()` adds `names` to every Pokémon build the API returns; also the `/api/names` tables | Renovate |
| 16 | **Data version** | `@pkmn/dex` pin + `@pkmn/mods` pin + corrections hash, e.g. `0.11.0+0.11.0` | `data-version.ts`, read from core's `package.json` at build time | Bundled into the web app via `@myvgc/core/schema` | Moves on its own with every bump or correction |
| 17 | **Sprites** | 96×96 WebP per species/form, 383 files (1.9 MB) | PokeAPI `sprites` repo, `sprites/pokemon/versions/generation-ix/champions/icons/`, commit `c0542f7` (2026-11-13). `SPRITE_FILES` = generated rows + 22 `BY_HAND` rows | Committed under `apps/web/public/sprites/`; served from MyVGC's origin; precached by the service worker | Human: bump `POKEAPI_SPRITES.commit`, add rows, run `pnpm sprites:update`, commit |
| 18 | **Item icons** | 48×48 WebP per held item, 167 files (668 KB) | PokeAPI `sprites/items/` at the same commit; `ITEM_ICON_FILES` (166 generated + Leek → `stick.png`) | Committed under `apps/web/public/item-icons/` | Same human step |
| 19 | **Type icons** | 48×48 WebP per type, 18 files | PokeAPI `sprites/types/generation-ix/champions/small/` at the same commit; `TYPE_ICON_NUMBERS` hard-coded | Committed under `apps/web/public/type-icons/` | Same human step (never expected to change) |
| 20 | **Official Team List PDF** | The fillable template for Teamsheet export | Play! Pokémon, committed at `apps/api/assets/team-list/play-pokemon-vg-team-list.pdf`; `TEAM_LIST_SHA256` and the field map in core | Read by the API from disk | Human, checked at the start of each Regulation (ADR 18 "Watch for reissues") |
| 21 | **Image reader's model and instructions** | Reads screenshots into `seenTeamSchema` | Anthropic API at runtime (`team-reader.ts`); the instructions name screens, not Champions lists | Runtime API call, online only | Human, under ADR 24's `pnpm accuracy` rule |

Not a dependency, despite the ticket's prompt: **`seenTeamSchema` holds no Champions lists.** Its fields are free strings (species, ability, item, Stat Alignment, moves) plus image kinds; the model is never given a names list. Names are matched afterwards in `readBuild()` through `champions.*`, and stat values are checked against `championsNames().baseStats`. So a data bump changes what the reader *accepts* and how it works out Stat Points, but not the schema or prompt, and ADR 24's `pnpm accuracy` rule is not triggered by a bump. [code]

### 1.2 Which features use which piece

`N` = names list (`/api/names`), `P` = Pokédex details (`/api/pokedex`), `S` = server-side `@pkmn` look-ups.

| Feature | Uses | Where |
|---|---|---|
| **Pickers** (species, move, item, ability, Stat Alignment) | 1–4 names, 4 per-species abilities, 6 base stats (stat calculator), 7 types, move power/accuracy (N); 13 Stat Alignments; 17–19 Sprites and icons | `useChampionsNames`, `NamePicker.vue`, `BuildEditor.vue`, `useStatValues`, `useMoveNumbers` |
| **Names list** itself | 1–7, 14 | `championsNames()` in `champions.ts`, served at `/api/names` |
| **Pokédex** (tab and pages) | 1–5, 9, 10, 14 (P); N; 8 type chart; 17–19 | `championsPokedex()` in `pokedex-data.ts`, reads `modDexes.champions` only; `pages/pokedex/*` |
| **Detail tooltips** | P and N | `ShortCard.vue`, `PokedexEntryShell.vue` |
| **Paste reading and writing** | 1–4, 13, 15 (S) | `readPaste`/`writePaste` in `paste.ts`, `/api/teams` routes |
| **Save-time checks** (ADR 14) | 1–4, 13 (S), any Regulation | `checkPokemon` in Team and Round routes |
| **Legality checks** (ADR 18) | 1–5, 11 (S), the mapped mod only | `judgeTeam` in Team and Tournament responses |
| **Image reader** | 21 at runtime; then 1–4, 13 names (S) and 6 base stats (N) in `readSeenTeam`/`readBuild` | `team-reader.ts`, `seen-team.ts`, `read-build.ts` |
| **Teamsheet reading** (teamsheet.gg PDFs) | 1–4, 6, 13 (S) | `readTeamsheet` → `readBuild` |
| **Teamsheet export** | 15 names, 6 base stats (stat values), battle-only form → base form across all `modDexes`, 20 PDF | `teamsheet-writer.ts`, `/teamsheet-export` route |
| **Offline device cache** (ADR 17) | N and P keyed by 16 `DATA_VERSION`, refreshed daily or at once on a new version; 17–19 precached by the service worker; 12 calendar | `device-copy.ts`, `device-names.ts`, `device-pokedex.ts`, `nuxt.config.ts` `globPatterns` |
| **Calendar / current Regulation** | 12, and 11 for the `checked` badge | `/api/calendar` |

## 2. Strengths and weaknesses inside MyVGC

| Dependency | Shape stability | Work it costs us | If it goes stale | If it disappears |
|---|---|---|---|---|
| **`@pkmn/dex` + `@pkmn/mods`** | Typed `Dex` API, stable across 0.10.x → 0.11.0 (only `ModData` loosened; DEV-364). But mod *layout* shifts with each Regulation: `champions` silently moves to the newest Regulation; the old one gets `championsreg<x>` **or nothing** (M-D, 2026-12-02); `championsregma` was renamed to `championsregmb` in `pkmn/ps` on 2026-09-23 and M-A's rules dropped [api]. Subpath types aren't exported, so `pkmn-mods.d.ts` is hand-kept | Near zero for a plain bump (Renovate + checks). A new Regulation is a human PR across `calendar.ts`, `champions.ts`, `pkmn-mods.d.ts`, tests | New species, moves, items, abilities and learnsets are missing from pickers, Pokédex, paste reading (rejected as unknown, ADR 14) and the image reader (flagged "Couldn't read"); the new Regulation's Teams show "Not checked". This is M-D today | Pinned versions keep working indefinitely from npm's cache; no new data ever. A fork or another source would have to fit `Dex`'s interface or `champions.ts`, `pokedex-data.ts`, `legality.ts`, `teamsheet-writer.ts` change |
| **Showdown** (through @pkmn) | Not a library; layout can change (DEV-463). Lands a Regulation over many commits: M-D's 10 Champions commits ran 2026-12-02 07:59 to 2026-12-03 06:33 UTC, including "Fix build" and "Preserve Regulation M-B" [api] | None directly today | Its text lags behaviour: ~12 entries need MyVGC corrections (DEV-262) | — |
| **Hard-coded core tables** (Stat Alignments, types, type chart, PP formula, `BANNED_TAGS`) | Fully ours; tests compare most against `@pkmn` | Tiny | A rule change (e.g. a Regulation that bans differently) is invisible until a human reads Showdown's `rulesets.ts`; `BANNED_TAGS` is not tested against each mod | n/a |
| **Text corrections** (`MOVE_CORRECTIONS`, `ABILITY_CORRECTIONS`) | Ours; `replacing()` throws when upstream text moves | Read the mod's overrides at each bump | Pokédex text wrong for Champions | n/a |
| **Balance corrections** | Ours; expiry test against `@pkmn` | Hand-written per patch; removed in the catching-up bump | A wrong `to` stays wrong until the bump disagrees (ADR 36) | n/a. Note: cover numbers only, not new species/moves/learnsets (DEV-463) |
| **PokeAPI `sprites`** | Files named by PokeAPI numeric IDs (forms 10xxx), so `SPRITE_FILES` is our own table; 22 + 1 hand rows for naming mismatches. Item folder mixes 30 px and 160 px art (ADR 32) | Each new species/form or held item: rows + `pnpm sprites:update` + commit, by a human. **Tests fail a bump until it's done**, so a bump adding species can't auto-merge | Champions icons arrived 2026-07-25 (M-A/M-B, ~108 days after launch), 2026-09-10 (M-C, +1 day), 2026-10-15; **none for M-D yet** (no Heatran icon at `master`; Heatranite exists in `sprites/items`) [api] | Committed files keep working; new species show a gap (ADR 29). The test, though, would block every bump adding species |
| **Team List PDF** | Fixed bytes, SHA-checked | Check per Regulation by hand | Export uses an outdated form | Export keeps working from the committed file |
| **Anthropic model** (image reader) | Schema is ours | `pnpm accuracy` before/after on reader changes | n/a | Reading from screenshots fails; nothing else |

## 3. Today's process, end to end

### 3.1 The path

1. **The game goes live** with a Regulation or Balance patch (Regulations at 02:00 UTC).
2. **Showdown** commits the data to `smogon/pokemon-showdown` `data/mods/champions*` (hours; sometimes over 1–2 days).
3. **@pkmn** maintainer runs `pkmn/ps`'s `import`, fixes, tests and publishes `@pkmn/dex` and `@pkmn/mods` to npm **by hand** (no workflow publishes; DEV-364). *Human, outside MyVGC.*
4. **Renovate** (`renovate.json`, daily 00:00–03:59 UTC, only the two @pkmn packages, grouped, `rangeStrategy: pin`, `automerge` via GitHub auto-merge, merge commit) opens a bump PR. *Automated.*
5. **Required checks** on the PR: `check` (typecheck, lint, format, tests), `smoke / smoke`, `risky-change-gate` (a bump touches only `packages/core/package.json` and `pnpm-lock.yaml`, not risky). Data-specific tests that stop a bump on purpose: unknown Champions mod; `champions` holds a different Regulation than `REGULATION_MODS` says (DEV-464); stale text (`replacing`, `move-numbers.test.ts`); Balance-correction expiry; **a species/form without a Sprite row; a held item without an Item icon row**. *Automated; a failure means a human.*
6. **Human steps when a check fails**: map the new mod (`adding-a-regulation.md`), fix text corrections, remove expired Balance corrections, add Sprite/Item icon rows and bump the PokeAPI pin then `pnpm sprites:update` (only possible once PokeAPI has the files).
7. **Merge** to `main` by GitHub auto-merge. *Automated.*
8. **`auto-release.yml`** sees the pin or `balance-corrections.ts` change, tags the next patch version, and calls `release.yml`: smoke test, multi-arch build, push `ghcr.io/jobanmendpara/myvgc:<v>` and `:latest`. *Automated.* (Note: no GitHub Release object is created; `gh release list` shows v0.3.0 as latest while tag v0.3.1 exists. DEV-394 is open.) [run]
9. **`deploy.yml`** runs after Auto-release; if a version tag points at the commit, it calls `scripts/coolify-deploy.sh`. *Automated in design; today it deploys nothing because the Coolify variables are unset* [run].
10. **Users' devices**: the web app's bundled `DATA_VERSION` changes, so on the next visit the names list and Pokédex are refetched at once (otherwise daily); the new service worker waits for the User's Reload before Sprites/icons update. Self-hosters get it when they pull `:latest` (ADR 2, ADR 34 scope).

Separately: **dates** never need a release (Admin on `/admin`, ADR 39); **Balance corrections** are a human PR on patch day that auto-releases on merge; **Sprites and icons** move only by a human PR.

### 3.2 Measured times

MyVGC's first commit and v0.1.0 were 2026-11-03, so for M-A, M-B and M-C only the upstream legs can be measured. Times UTC.

| Event | Live in game | Showdown has it | @pkmn on npm | PokeAPI icons | MyVGC Users |
|---|---|---|---|---|---|
| **M-A** (launch) | 2026-04-08 | 2026-04-11 02:29, `b555f4d8` "Implement Champions" (~3 days) | `@pkmn/mods` 0.10.9 first exports `./champions`, 2026-05-14 01:02 (~36 days) | 2026-07-25, `8dfa3d97` (~108 days) | n/a (before MyVGC). M-A is now unmapped (`null`): its mod was renamed away in `pkmn/ps` on 2026-09-23 |
| **M-B** + game 1.1.0 | 2026-06-17 | 2026-06-17 23:10, `665f507b` "Implement 1.1.0 changes" (same day) | 0.10.11, 2026-06-18 23:03 (~1 day) | 2026-07-25 (~38 days) | n/a (before MyVGC) |
| **M-C** | 2026-09-09 02:00 | 2026-09-09 07:32, `812501ed` (~5.5 h) | 0.10.12, 2026-10-28 22:59 (**49 days**) | 2026-09-10, `2ecb4eea` (~1 day) | Present from MyVGC's first release (v0.1.0, 2026-11-03, @pkmn 0.10.13) |
| **M-D** + v1.3.0 + December 2026 Balance patch | 2026-12-02 02:00 | 2026-12-02 07:59 `273d6e76` v1.3.0 data, 08:04 `d5a4a8f1` balance changes, 08:47 ability changes, then 7 more fixes to 2026-12-03 06:33 (~6 h for the bulk, ~29 h for the tail) | **Not published** as of 2026-12-03 ~09:40 (`latest` = 0.11.0 from 2026-11-09): 31+ h and counting | **None** as of 2026-12-03 | Dates on the calendar (migrations 0019/0020); M-D and M-C Teams "Not checked"; no M-D species, moves or patched numbers. `BALANCE_CORRECTIONS` is still empty: no correction was written for the December patch |

The one data bump MyVGC has shipped: **@pkmn 0.11.0** (npm 2026-11-09 20:22) → PR #678 merged by hand 2026-12-01 21:45 (DEV-371; ~22 days, held back on purpose until the Renovate App could be installed after it) → Auto-release tagged `v0.3.1` and finished 21:56 (**11 minutes**) → Deploy run at 21:56 **deployed nothing** (Coolify variables unset). It carried no Champions data change (DEV-364). [run][doc]

Renovate is installed (it opened PR #679 "Migrate Renovate config", 2026-12-01) but has opened no bump PR, since npm has nothing newer than the pin. [api]

## 4. What this means for the map [inference]

- The binding constraint for "day 1" is @pkmn's manual publish; MyVGC's own leg (checks + release) is ~10–20 minutes when no human is needed.
- A Regulation that adds species is **never** human-free under today's design: the mod mapping and the Sprite/Item icon tests both need a person, and the icon step depends on a third upstream (PokeAPI) with its own lag. The map's open question about Sprites on day 1 is live: either the tests stop gating bumps (a missing Sprite already degrades gracefully at runtime) or Sprites need another source.
- The Deploy leg needs the Coolify variables set before any measurement of "time to the hosted install" is meaningful.
- Any route change touches `DATA_VERSION`'s format (it's built from the @pkmn pins) and the device cache's freshness rule (ADR 17), but not the image reader's schema.

## 5. Documents behind the current process

| Document | What it decided or says |
|---|---|
| ADR 12 `0012-champions-only.md` | Champions only; data from Showdown via `@pkmn/dex` + `@pkmn/mods`, pinned exactly (amended by ADR 34: Renovate bumps the pin). |
| ADR 14 `0014-showdown-ids-and-paste-validation.md` | Store Showdown IDs, look names up from the data; reject names in no Regulation; Stat Alignments hard-coded with a test. |
| ADR 16 `0016-season-and-regulation-calendar-in-core.md` | Superseded by ADR 39; dates used to ship as constants in core. |
| ADR 17 `0017-offline-tolerant-web-app.md` | Web app never loads Showdown's data; names list and Pokédex details cached on the device, refetched daily or when `DATA_VERSION` changes; Sprites/icons precached. |
| ADR 18 `0018-warn-about-illegal-teams.md` | Legality is a warning; each Regulation maps to a mod or is "Not checked"; rules checked and where. |
| ADR 18 `0018-bundle-official-team-list-pdf.md` | Team List PDF committed and SHA-checked; re-check at each Regulation. |
| ADR 24 `0024-reading-teams-from-files.md` | Image/PDF reading makes drafts; names matched through the Champions data; stat values to Stat Points via base stats; `pnpm accuracy` rule. |
| ADR 29 `0029-sprites-from-pokeapi-champions-icons.md` | Sprites from PokeAPI's Champions icons at a pinned commit, committed as WebP, own mapping table. |
| ADR 32 `0032-item-icons-and-type-icons-from-pokeapi.md` | Item and Type icons from the same pin; a test fails when a held item lacks an icon. |
| ADR 34 `0034-pokemon-data-updates-and-releases-itself.md` | Renovate bumps @pkmn, auto-merge on required checks, auto-release on bump or corrections change, Coolify redeploy; when a human is needed. |
| ADR 36 `0036-balance-corrections-over-showdowns-data.md` | Balance corrections table over @pkmn's numbers, with an expiry test that fails the catching-up bump. |
| ADR 39 `0039-the-calendar-lives-in-the-database.md` | Dates in the database, edited by an Admin; only the mod mapping needs code. |
| `docs/research/pokemon-champions-data.md` | Game status, Regulation dates, Showdown/@pkmn/PokeAPI as sources; recommends Showdown via @pkmn. |
| `docs/research/sprite-sources.md` | Compared Sprite sources; picked PokeAPI's Champions icons. |
| `research/pkmn-publish-lag` branch, `pkmn-publish-lag.md` (DEV-364) | @pkmn publishes by hand; lag 10 h to 49 days; no nightly; ask for one-off releases. |
| `research/pokedex-data-sources` and `research/champions-pokedex-data` branches (DEV-262) | Showdown via @pkmn covers the Pokédex, with PP, height and ~12 stale texts as MyVGC's own corrections; other text sources unlicensable. |
| `research/stale-move-descriptions` branch (DEV-367) | The one-percentage text rule; no move disagrees today. |
| `research/renovate-smoke-gate` branch (DEV-366) | A bot bump can auto-merge on the existing required checks. |
| `research/item-and-type-icon-sources` branch | Sources for ADR 32. |
| `research/coolify-redeploy` branch | How Deploy calls Coolify (DEV-380). |
| `docs/wiki/adding-a-regulation.md` | Dates vs mod; step-by-step for mapping a new mod; DEV-464's note on M-D arriving without a mod for M-C. |
| `docs/wiki/patch-day.md` | Ask @pkmn for a release; write Balance corrections; remove them in the bump. |
| `docs/wiki/balance-patches-round-2026-11-30.md` | How DEV-374 to DEV-382 built the automation in one day, with merge times. |
| `docs/wiki/icons-rollout.md`, `docs/wiki/sprites-rollout.md` | How Item/Type icons and Sprites were rolled out. |
