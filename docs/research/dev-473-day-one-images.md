# Day-1 Sprites and Item icons when PokeAPI lags

Checked 2026-12-03 (about 09:45 UTC) for DEV-473, part of the map DEV-465. The question: how can a new species, form or held item show up on day 1 without waiting for PokeAPI, and what does each way do to ADRs 29, 32 and 34, the service worker's precache and Sprite styles? This note doesn't choose; DEV-463 does.

Method and labels:
- **This repo** at `jobanmendpara/myvgc@f6c269c` (`origin/main`): `packages/core/src/{sprites,icons}.ts`, `packages/core/scripts/update-sprites.ts`, `packages/core/test/{sprites,icons}.test.ts`, `apps/web/app/components/{Sprite,ItemIcon}.vue`, `apps/web/nuxt.config.ts`, `.github/workflows/{auto-release,risky-change-gate}.yml`, `renovate.json`, ADRs 29, 32, 34, `docs/research/sprite-sources.md`, `docs/wiki/{sprites,icons}-rollout.md`, `CONTEXT.md`.
- **GitHub API** (`gh api`) on `PokeAPI/sprites` (commits, PRs, PR #307's files), `smogon/sprites` (commits, `src/champions/`, `smogon.build.ts`, `rules/modelslike.ts`, README) and `smogon/pokemon-showdown` (commit `273d6e76`, M-D's data).
- **HEAD requests** on `raw.githubusercontent.com/PokeAPI/sprites/<ref>/…`, `play.pokemonshowdown.com/sprites/…` and `www.serebii.net/…` for status and `Last-Modified`.
- A scratch script matched MyVGC's 382 `SPRITE_FILES` IDs to `smogon/sprites/src/champions/` file names by rule, using `@pkmn/dex` 0.11.0.
- Labels: **[verified]** (checked against the owning source or measured here), **[inferred]** (follows from verified facts), **[unverified]**.

## Summary

- **Item icons don't lag for M-D.** All 12 held items M-D adds to Champions (Adrenaline Orb, Assault Vest, Choice Band, Choice Specs, Flame Orb, Mirror Herb, Toxic Orb, Weakness Policy, Heatranite, Latiasite, Latiosite, Tatsugirinite) are already in `sprites/items/` **at the commit MyVGC pins** (`c0542f7`). What blocks them is only MyVGC's hand step: a row in `ITEM_ICON_FILES` and a `pnpm sprites:update` run. Every row follows the documented naming rule. **[verified]**
- **Sprites do lag.** PokeAPI has no M-D Champions icons on `master`. A contributor opened PR #307 ("Add Reg M-D Sprite icons", 32 icons) 14 h 21 min after M-D went live; it is unmerged and unreviewed 31 h after go-live. Earlier Champions PRs merged 2 to 56 h after they were opened. **[verified]**
- **A faster source with the same art exists.** `smogon/sprites` keeps the Champions icons in `src/champions/`: 128 × 128 PNG, visually the same art as PokeAPI's Champions icons, named from Showdown names. M-D's arrived at 03:33 UTC on 2026-12-02, **1 h 33 min after go-live**. Earlier Regulations arrived 1 to 3 days after theirs. 379 of MyVGC's 382 Sprites match a file by a simple rule; the other 3 have no file of their own and can use the base form. Its terms are the same "property of Nintendo / Game Freak / The Pokémon Company" with no licence file. The "talk to us first" request covers only community-drawn Gen 5-style Sprites, not these. **[verified]** for facts, **[inferred]** for the terms reading.
- **Showdown's served Sprites** (`play.pokemonshowdown.com/sprites/gen5` and `dex`) had M-D's four new Megas at 03:18 to 03:19 UTC, 1 h 18 min after go-live, as 96 px renders. They still lack 11 Megas (unchanged since `sprite-sources.md`), and there is no served Champions set. Hotlinking breaks ADR 29's "never asks a third party". **[verified]**
- **Serebii** had Mega Heatran and Mega Tatsugiri images on 2026-04-02, before Champions launched, but they are HOME-style art under "All Content is © Copyright of Serebii.net". ADR 32 already ruled it out for redistribution. **[verified]**
- **The UI already copes with a missing image.** `Sprite.vue` shows a dashed circle the Sprite's size, and `ItemIcon.vue` an empty gap the icon's size. Sizes come from `spriteSize(surface, style)`, so all three Sprite styles keep their layout. A missing file is a 404 from Hono and from the service worker. **[verified]** What blocks a Data bump is **only the tests**: `sprites.test.ts` and `icons.test.ts` require a row and a file for every Champions species, form and held item. **[verified]**
- **What the facts favour (not a decision).** Decouple images from Data bumps: let a bump merge with gaps (tests stop requiring full coverage), and let a separate, automated **image bump** fill the gaps. That bump would be generated from `smogon/sprites` (or PokeAPI when it catches up) and released on merge. Item icons need only the automation, since PokeAPI already has them. **[inferred]**

## 1. Why a Data bump waits today

- `packages/core/test/sprites.test.ts`: "has a row for every Champions species and form", "has no row for anything that is not a Champions species or form", "include a WebP file for every row", "hold nothing but those files and the notice". `icons.test.ts` has the same four for held items. **[verified]**
- `SPRITE_FILES` and `ITEM_ICON_FILES` are literal tables (`GENERATED` plus `BY_HAND`). The script `pnpm sprites:update` downloads from `raw.githubusercontent.com/PokeAPI/sprites/<pinned commit>/…`, converts to WebP and writes `apps/web/public/{sprites,item-icons,type-icons}/`. Nobody runs it but a person. **[verified]**
- So a Renovate Data bump that adds species or held items fails `check`, which is a required check. GitHub's auto-merge "merges a pull request automatically after all required reviews and status checks pass" ([GitHub docs](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request)). The bump stays open until a person adds rows and reruns the script, which needs the files upstream. **[verified]**
- The "no row for anything that is not in Champions" tests also block a bump that **removes** a species or item from Champions. **[inferred]** from the test code.

## 2. What M-D adds

From Showdown commit [`273d6e76`](https://github.com/smogon/pokemon-showdown/commit/273d6e76) (`data/mods/champions/items.ts`, `formats-data.ts`) and PokeAPI PR #307's file list:

- **Held items** newly allowed: `adrenalineorb`, `assaultvest`, `choiceband`, `choicespecs`, `flameorb`, `mirrorherb`, `toxicorb`, `weaknesspolicy` (each loses `isNonstandard: "Past"`), plus `heatranite`, `latiasite`, `latiosite`, `tatsugirinite` (set to `isNonstandard: null`). **[verified]**
- **Item icons at PokeAPI's pinned commit `c0542f7`**: HEAD 200 for all 12 by the `ITEM_ICON_FILES` rule (`adrenaline-orb.png` … `tatsugirinite.png`), and the same on `master`. **[verified]**
- **Species and forms** in PR #307: Grumpig, Flygon, Zangoose, Seviper, Kecleon, Regirock, Regice, Registeel, Latias, Latios, Porygon-Z, Heatran, Regigigas, Cryogonal, Cobalion, Terrakion, Virizion, Regieleki, Regidrago, Grafaiai, Flamigo, Dondozo and Tatsugiri. Forms: Latias-Mega and Latios-Mega (10062, 10063), Greninja-Bond (10116), Tatsugiri-Droopy and -Stretchy (10258, 10259), Heatran-Mega (10311), and three Tatsugiri Megas (10322 to 10324). IDs were resolved through `pokeapi.co/api/v2/pokemon/<id>`. **[verified]** Whether that's every M-D species wasn't cross-checked against Showdown, because @pkmn hasn't published M-D. **[unverified]**

## 3. Image sources

### 3.1 PokeAPI `sprites` (today's source, ADRs 29 and 32)

- Champions icon history (`sprites/pokemon/versions/generation-ix/champions`): #244 merged 2026-07-25 (M-A and M-B, about 108 days after launch), #267 2026-09-06 (shinies), #277 2026-09-10 12:23 (M-C, live 2026-09-09: +1 day), #294 2026-10-15 (icons). **[verified]**
- PR timings: #244 opened 07-22, merged after 56 h. #267 merged after 9 h, #277 after 21 h, #294 after 2 h. All were merged by the same maintainer. **[verified]**
- **M-D: PR #307** by the same contributor as #244, #267 and #277. Opened 2026-12-02 16:21 UTC, 32 files added under `champions/icons/`, head `c36a77a` on a fork, "mergeable_state: blocked", no reviews or comments as of 2026-12-03 09:45. **[verified]**
- `master`'s latest commit is `97d1af6` (2026-11-30, animated DS-style sprites), which has no M-D files. **[verified]**
- **Pinning the PR's head commit** would get the files today; `raw.githubusercontent.com` resolves fork commits in a PR. **[inferred]**: not tried. It pins art that PokeAPI hasn't accepted, which may be force-pushed or changed. ADR 29 pins a PokeAPI commit, so this would at least need the ADR's wording relaxed. **[inferred]**
- Item folder: `sprites/items/` last changed 2026-10-17 (#296, "item sprites from gen 8 games onwards"). Z-A Mega Stones arrived 2026-02-18 (#197). Item icons for Champions items have been there **before** Champions allowed the items, at least for M-D. **[verified]**

### 3.2 `smogon/sprites` `src/champions/` (the art behind Showdown's sprites)

- Folder history: `60a31720` 2026-04-11 (M-A live 04-08: +3 days), `32a4c591` 2026-06-18 02:43 (M-B 06-17: +1 day), `36b143e6` 2026-09-11 (M-C 09-09: +2 days), `0bbbc360` 2026-08-23 (renamed by name), **`b105c8c1` "Update Champions" 2026-12-02 03:33 UTC (M-D live 02:00: +1 h 33 min)**, 64 files: normal and shiny for each M-D species and form. **[verified]**
- 852 files, 426 non-shiny, named `s<base>[-o<forme>].png` with spaces and hyphens as `_` (`sraichu-omega_x.png`, `statsugiri-ocurly_mega.png`, `smeowstic-of_mega.png`). **[verified]**
- `sheatran-omega.png` and `sgarchomp.png` are 128 × 128 RGBA PNGs. `sgarchomp.png` looks the same as PokeAPI's `champions/icons/445.png`, also 128 × 128 RGBA, with different bytes. They appear to be the same Champions icon art. **[verified]** that they look the same; **[inferred]** that they share an origin.
- **Mapping.** By the rule `s` + base species + (`-o` + forme), lower-cased with `'`, `.`, `:` and `%` dropped and spaces or hyphens as `_`: 377 of MyVGC's 382 `SPRITE_FILES` IDs match a file. Two more match once `’` is dropped too (Farfetch’d, Sirfetch’d). Three have no file of their own: Mimikyu-Busted, Polteageist-Antique, Sinistcha-Masterpiece. Their base form's file is the natural stand-in. MyVGC already uses PokeAPI's `855-antique` and `1013-masterpiece` for the last two. **[verified]** (scratch script over `@pkmn/dex` 0.11.0)
- So a table for this source is almost entirely derivable from Showdown names. A new species needs no hand row unless its name breaks the rule. **[inferred]**
- **Use in Showdown.** `rules/modelslike.ts` turns `src/champions/*.png` into 90 px GIFs for the `xy` and `ani` sets, and `smogon.build.ts` uses them for social images. There is no served `champions/` folder (`play.pokemonshowdown.com/sprites/champions/…` is a 404). **[verified]**
- **Terms.** README "License": code is MIT; "The sprites themselves are property of Nintendo / Game Freak / The Pokémon Company, though Black & White sprites for Pokémon from later generations were created by artists in the community … please talk to us first before using them." GitHub reports no licence. The Champions icons are game art, not community Gen 5-style art, so the "talk to us first" request doesn't read as covering them. **[inferred]** No written grant to copy them was found. **[unverified]** whether Smogon has a policy elsewhere. In practice this is the same footing as PokeAPI (TPC's art, a wrapper that claims nothing), minus PokeAPI's explicit "you can just download the entire contents". **[inferred]**
- No item icons are in `src/champions/`. Showdown's `itemicons-sheet.png` was last modified 2026-06-21. Its cells include community art (ADR 32). **[verified]**

### 3.3 Showdown's sprite server (`play.pokemonshowdown.com/sprites`)

- `gen5/` and `dex/` had `heatran-mega`, `tatsugiri-curlymega`, `-droopymega` and `-stretchymega` with `Last-Modified` 2026-12-02 03:18 to 03:19 UTC. That's 1 h 18 min after go-live, and earlier than the `smogon/sprites` commit, so the server isn't deployed only from that repo's history. **[verified]** for the dates; how it's deployed is **[unverified]**.
- `gen5/heatran-mega.png` is a 96 × 96 RGBA render, not Gen 5 pixel art. `home-centered/` and `ani/` have none of the four. **[verified]**
- The 11 Megas `sprite-sources.md` found without a static Sprite (`raichu-megax`, `staraptor-mega`, `falinks-mega` and so on) are still 404 in `gen5/`. **[verified]** So the served sets are worse than `src/champions/` for coverage.
- Using it at runtime would break ADR 29 ("the browser never asks a third party for a Sprite"), offline use and precaching (ADR 17). `@pkmn/img`'s README asks people to host their own copy to spare Showdown's bandwidth (`sprite-sources.md` §2). **[verified]**

### 3.4 Serebii

- `www.serebii.net/pokemonhome/pokemon/small/485-m.png` (Mega Heatran) and `978-ms.png` (Mega Tatsugiri) have `Last-Modified` 2026-04-02, **six days before Champions launched**. `380-m.png` (Mega Latios) dates from 2020. **[verified]** So Serebii can be first.
- The art is HOME-style, a different style from the Champions icons. Mixing styles is what ADR 29 avoids. **[verified]** for the URL path; the style comparison is **[inferred]**.
- Terms: "All Content is © Copyright of Serebii.net 1999-2026." ADR 32 found that its terms don't allow redistribution. **[verified]**

### 3.5 Game datamines and others

- Datamined Champions assets reach the public through contributors to PokeAPI and `smogon/sprites`. Neither says where its Champions files come from (`sprite-sources.md` §3). **[inferred]**: no first-party datamine repository was found for Champions, and a datamine has no licence of its own.
- Bulbapedia and WikiDex: ruled out for redistribution in ADR 32's research. PMD SpriteCollab: CC BY-NC, a different style, and incomplete for Champions Megas (`sprite-sources.md` §5). **[verified]** (earlier research)

## 4. Ways to have images on day 1

### A. Switch the Sprite source to `smogon/sprites` `src/champions/` (PokeAPI as a fallback)

- **Day 1:** yes for M-D (+1.5 h), 1 to 3 days for earlier Regulations. Still behind @pkmn, which hasn't published M-D after 31 h. **[verified]**
- **ADR 29:** a new or amended ADR. The source changes from PokeAPI to `smogon/sprites` at a pinned commit, still committed as WebP, served from MyVGC's origin and not mixed with other styles, since it is the same art. The table becomes a rule plus about 3 exceptions instead of 382 rows. The Settings footer and the README credit change ("Sprites from Smogon's sprite repository"). **[inferred]**
- **ADR 32:** unchanged. Item icons stay with PokeAPI, which has had every M-D item since before M-D. **[verified]**
- **Precache:** same size order. 128 px source art converted to 96 px WebP like today, about 1.3 MB for about 400 Sprites. **[inferred]** from ADR 29's measurement.
- **Sprite styles:** none. Same pixel size and same art. **[inferred]**
- **ADR 34:** nothing on its own. Someone still has to run the script, and the tests still block the Data bump. It only shortens the wait for the files.

### B. Let a Data bump merge with gaps, and a separate image bump fill them

- **Mechanism:** the tests stop requiring a row for every Champions species and item. They keep requiring that every row has a file and every file has a row. The UI already shows the gap (`Sprite.vue`'s dashed circle, `ItemIcon.vue`'s empty box). A missing file is already a 404 on the server and in the service worker (`navigateFallbackDenylist`). **[verified]**
- **A placeholder image** (one generic WebP, such as a silhouette or a Poké Ball outline) instead of the gap adds nothing the gap doesn't do. A per-ID copy would be a fake file the tests would have to tell apart from a real one. A single placeholder file would need the components to switch `src` on error, which is what the gap already does with CSS. So the existing gap *is* the placeholder. **[inferred]**
- **ADRs 29 and 32:** both say a missing Sprite or Item icon "shows as a gap beside the name". The "Upkeep" bullets ("a Vitest test fails…; the failing test makes sure someone notices") change, so a new ADR or an amendment is needed. `docs/adr/*` is a risky path, so that PR needs the maintainer's `approved` label. **[verified]**
- **Precache:** a missing file isn't precached. When the image bump adds it, `globPatterns` (`sprites/*.webp`, `item-icons/*.webp`) picks it up, a new service worker is built, and Users get it after the Reload prompt. **[verified]** from `nuxt.config.ts`.
- **Sprite styles:** the gap is sized by `spriteSize(surface, style)`, so Inline, Leading slot and Stacked tiles keep their layout. Stacked tiles shows a dashed circle over the name. **[verified]** from `Sprite.vue`.
- **ADR 34:** a Data bump with new species or items can auto-merge and auto-release again. The image bump isn't a Data bump, so `auto-release.yml` (which looks only at the @pkmn versions and `balance-corrections.ts`) wouldn't release it. Either widen the trigger to `apps/web/public/{sprites,item-icons}/`, or let images ride the next release. **[verified]** for the trigger.

### C. Turn the missing-image failure into a warning

- Vitest has no "warn" outcome. The choices are a `console.warn` in a passing test (nobody reads it), `it.todo` (static), or **moving the coverage assertions into a separate CI job that isn't a required check**. GitHub auto-merge ignores non-required checks, so a red "images" check would show on the bump without blocking it. **[verified]** that auto-merge waits only on required checks; the rest is **[inferred]**.
- Adding a job means editing `.github/workflows/`, a risky path, once. **[verified]**
- Effect on ADRs 29, 32 and 34, precache and Sprite styles: the same as B. C is how B keeps "someone notices". A red non-required check on a bot PR that has already merged is easy to miss, so a scheduled check that opens a Linear issue, like `report-failure.yml` does, would be a stronger signal. **[inferred]**

### D. Automate the image bump

- A scheduled workflow (or one triggered by a Data bump merging) works out which Champions species and held items lack a row. It derives each row by rule (items: the existing naming rule; Sprites: PokeAPI's name list, or `smogon/sprites`' name rule under A), checks the file exists upstream, runs `pnpm sprites:update`, and opens a PR that auto-merges on the required checks. **[inferred]**
- For M-D's **items** this works today against the existing pin: all 12 files are at `c0542f7`. **[verified]**
- For M-D's **Sprites** it works today only with A (`smogon/sprites`) or with an unmerged PokeAPI commit. **[verified]**
- **ADR 34:** a second kind of bot PR that merges by itself. Renovate's config doesn't cover it, so it needs a GitHub App or token that can push and open PRs. Adding the workflow touches `.github/` (risky path, once); its PRs touch `packages/core/src/{sprites,icons}.ts` and `apps/web/public/…`, which are not risky. **[verified]** for the risky-path list.
- **ADRs 29 and 32:** "Upkeep" becomes automatic. The "Committed files" rule holds, because the bot commits them. **[inferred]**

### E. Pre-stock icons ahead of the data

- `sprites/items/` already holds icons for held items Champions doesn't allow yet: all 12 of M-D's, at a commit from November. **[verified]** Committing icons for every held item Showdown knows (not just Champions-allowed ones) would make most new items show on day 1 with no step at all. At ADR 32's measured ~480 bytes per icon, a few hundred extra cost well under 0.5 MB of precache. **[inferred]** The item count and size weren't measured.
- For Sprites this helps less. PokeAPI's Champions icons folder has 452 files against 382 used, but none of M-D's species were among them (PR #307 adds them). New Sprites for a Regulation are, so far, new art. **[verified]**
- Changes ADR 32's "only Champions held items" scope and its "holds nothing but those files" test, and grows the precache a little. **[inferred]**

## 5. Effect summary

| Option | Day-1 Sprites | Day-1 Item icons | ADR 29 | ADR 32 | Precache | Sprite styles | ADR 34 auto-merge |
|---|---|---|---|---|---|---|---|
| Today | No (PokeAPI: +1 to +108 days; M-D not yet) | Files there; blocked by hand rows | — | — | — | — | Blocked by tests for any bump that adds species or items |
| A. `smogon/sprites` source | +1.5 h for M-D, but still needs a person | — | New source, rule-based table | — | Same | None | Still blocked |
| B. Merge with gaps | Gap until the image bump | Gap until the image bump | Upkeep rewritten | Upkeep rewritten | Filled by the later bump (Reload) | Gap keeps every style aligned | Unblocked; images need a release trigger |
| C. Warning (non-required job) | As B | As B | As B | As B | As B | As B | Unblocked; red check is the signal |
| D. Automated image bump | As fast as its source (A: hours) | Same day (files already pinned) | Upkeep automated | Upkeep automated | New entries per bump | None | Second bot PR that auto-merges; needs push credentials |
| E. Pre-stock items | — | Day 1, no step | — | Scope widened | +small | — | Unblocks items only |

## 6. Facts for DEV-463

- The image gate is **separate from the data gate** and cheaper to remove: the UI already degrades, and the block is two test files. **[verified]**
- For M-D, PokeAPI blocks **Sprites only**. Item icons are a MyVGC-side step. **[verified]**
- The fastest public, same-style Sprite source is `smogon/sprites` `src/champions/`, at +1.5 h for M-D. Its file names follow from Showdown names, which removes the hand-kept table. Its terms are no clearer than PokeAPI's. **[verified]** / **[inferred]**
- Any change to the tests' "Upkeep" rule needs an ADR change (ADRs 29 and 32), which is a risky-path PR. **[verified]**

## Sources

- PokeAPI/sprites: [commits](https://github.com/PokeAPI/sprites/commits/master), [PR #307](https://github.com/PokeAPI/sprites/pull/307), [#244](https://github.com/PokeAPI/sprites/pull/244), [#267](https://github.com/PokeAPI/sprites/pull/267), [#277](https://github.com/PokeAPI/sprites/pull/277), [#294](https://github.com/PokeAPI/sprites/pull/294), [#296](https://github.com/PokeAPI/sprites/pull/296), [#197](https://github.com/PokeAPI/sprites/pull/197), [LICENCE.txt](https://github.com/PokeAPI/sprites/blob/master/LICENCE.txt).
- smogon/sprites: [`src/champions` history](https://github.com/smogon/sprites/commits/master/src/champions), [commit `b105c8c1`](https://github.com/smogon/sprites/commit/b105c8c1), [README licence](https://github.com/smogon/sprites#license), `smogon.build.ts`, `rules/modelslike.ts`.
- smogon/pokemon-showdown: [commit `273d6e76`](https://github.com/smogon/pokemon-showdown/commit/273d6e76).
- `play.pokemonshowdown.com/sprites/{gen5,dex,home-centered,ani}/…` HEAD requests, 2026-12-03.
- Serebii: [Champions Mega abilities](https://www.serebii.net/pokemonchampions/megaabilities.shtml), image HEAD requests, 2026-12-03.
- GitHub docs: [Automatically merging a pull request](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request).
- Earlier research: `docs/research/sprite-sources.md`; DEV-466's [`dev-466-game-data-inventory.md`](https://github.com/jobanmendpara/myvgc/blob/research/game-data-inventory/docs/research/dev-466-game-data-inventory.md).
