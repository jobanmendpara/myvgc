# What it would cost to build our game data from Showdown (DEV-468)

Researched 2026-12-03 for the map DEV-465. Related to DEV-463 (options 2 and 3).

## How this was researched

Primary sources only, cloned fresh on 2026-12-03:

- `smogon/pokemon-showdown` at `dd7a835c` ("Preserve Regulation M-B for VGC 2026 (#12525)", 2026-12-03 06:33 UTC), the head of `master`. Its git history and GitHub's check runs for its commits.
- `pkmn/ps` at `844023ce`, the head of `main`. Its `import` and `build` scripts, `dex/`, `mods/`, and its git history. Its last import is `2316008c` "Import smogon/pokemon-showdown@a78551b0" (2026-11-09).
- The npm registry's publish times for `pokemon-showdown` and `@pkmn/dex`.
- This repo at `origin/main` `f6c269c`: `packages/core`, `renovate.json`, `.github/workflows/auto-release.yml`, `risky-change-gate.yml`, the `Dockerfile`, ADRs 12, 17 and 34.

Option 3 was run for real, on macOS with Node 24.22.3. The exact steps are in [`dev-468-proof/option-3-build-pkmn.sh`](dev-468-proof/option-3-build-pkmn.sh). Option 2 was tried as a 45-line extraction script, [`dev-468-proof/extract-from-showdown.cjs`](dev-468-proof/extract-from-showdown.cjs). Nothing here was merged into `main`.

## Summary

| | Option 3: build `@pkmn/dex` and `@pkmn/mods` from `pkmn/ps` | Option 2: build our own data from Showdown |
|---|---|---|
| Did it work today against M-D's data? | Yes, after **3 hand fixes** to `pkmn/ps`'s output. One more gap (a new mod file) was **silent**: the build passed without it. | Yes. A 45-line script read both Champions mods from Showdown's own built `Dex` in **0.26 s**. The counts match option 3's output exactly. |
| Compute per run | About **4 min** from a fresh clone (2 min of it is `npm install`). | About **30 s** (clone, `npm ci`, `node build`, extract). |
| Code we'd own | A fork or patch set over `pkmn/ps`'s `import` (1,162 lines, self-described as "HERE BE DRAGONS") and `build` (182 lines), plus a publish workflow. | An extractor (about 200 lines) and a small look-up layer in `packages/core` (about 250–400 lines), replacing `@pkmn/dex`'s `Dex` (1,529 + 568 lines) for the parts we use. |
| Build effort | **2–3 days**: workflow, re-versioning, publishing to an npm scope we own, patches. | **4–6 days**: extractor, look-up layer, port 5 core files, tests, workflow. |
| Expected breakages | About **1 per new Regulation** (4 Regulations in 8 months), plus Showdown sim refactors. 9 of `pkmn/ps`'s last 12 imports needed hand edits to hand-written files. | About **4 a year**: Showdown changed the `Dex` API our extractor would read 4 times in the last 12 months. Each one fails closed (the bump PR fails). |
| Fix per breakage | 0.5–2 h, and it needs someone who knows `pkmn/ps`'s internals. Some gaps are silent. | 1–2 h, in our own code. |
| Drops into `packages/core` unchanged? | **Yes.** Typecheck passes, and `champions.ts`, `pokedex-data.ts` and `legality.ts` need no change. | **No.** The 5 files that read `@pkmn/dex` are ported to the new look-up layer. |
| Licence | MIT (Showdown) and MIT (`pkmn/ps`). Keep both notices. | MIT (Showdown). Keep its notice next to the generated files. |

Both options would have shipped M-D's half-landed data without a guard. Showdown landed M-D in at least 16 commits over about 22.5 hours, and its head still has an inconsistency (Tatsugiri's Megas are in the game, but their only ability is marked `Future`). `packages/core`'s tests catch that one. A quiet-period rule plus a green Showdown build at the pinned commit would cover the rest (see "Half-landed Regulations").

---

## Option 3: run `pkmn/ps`'s import and build ourselves

### What `pkmn/ps`'s tooling does

- `pkmn/ps` vendors Showdown and Showdown's client as git submodules (`vendor/pokemon-showdown`, `vendor/pokemon-showdown-client`; `.gitmodules`).
- `node import` runs `git submodule update --remote --rebase`, which always moves both to `master`. To pin a commit, check it out in the submodule and run `node import --debug`, which skips the pull (`import`, line 728).
- It then runs Showdown's own `node build`, reads the built `dist/data/*.js`, and writes:
  - `dex/data/*.json`: the base data for every generation, with descriptions merged in from `data/text/*`;
  - `mods/src/<mod>/*.ts`: Showdown's mod files, with `import('...')` type references stripped and a hand-maintained list of type imports added (`MOD_IMPORTS`, lines 156–310). For `champions` it also merges the mod's text into `abilities`, `items` and `moves` (lines 815–834);
  - `sim/`, `randoms/` and others we don't use.
- The script's own header calls it "the most 'HERE BE DRAGONS' and hacky code in the entire project" and says to "assume that whenever you run this script everything is broken unless `npm test:integration` and manual inspection suggests otherwise" (`import`, lines 14–17).
- It only copies mod files `pkmn/ps` already has: `MOD_FILES` is built from `mods/src`'s own tree (line 493), not from Showdown's.

### What happened when it ran against Showdown's `master`

| Step | Time | Result |
|---|---|---|
| `git clone pkmn/ps`, `git submodule update --init` | 17 s | OK, at `a78551b0` (the last import). |
| `npm install` (runs `subpkg install` for 14 packages and builds `@pkmn/sim`) | 1 min 57 s | OK. |
| `node import` | 4.7 s | Exit 0. Moved Showdown `a78551b0..dd7a835c` and the client `1b614d89..e834a42d`. Flagged 174 changed files, 4 of them red (fragile): `data/rulesets.ts`, `sim/global-types.ts`, `sim/teams.ts`, `test/sim/dex.js`. 131 files changed in `pkmn/ps`, +6,807/−2,387. |
| `@pkmn/dex-types` build | 1.8 s | OK. |
| `@pkmn/dex` build | 9.3 s | OK. `jest`: 23/23 pass. |
| `@pkmn/mods` build, first try | 13.5 s | **Failed, 12 TypeScript errors** in `champions/scripts.ts` and `champions/rulesets.ts`. |
| `@pkmn/sim` build | 19.4 s | OK. |
| `@pkmn/mods` build after 3 fixes | 31.6 s | OK. `jest`: 31/32 pass. |
| `packages/core` typecheck against the packed builds | | **Passes.** |
| `packages/core` tests | 4 s | 674/685 pass. The 11 failures are all real M-D data changes (below). |

The 3 hand fixes:

1. **Build `@pkmn/mods` against the new `@pkmn/sim`.** `mods` takes its types from the *published* `@pkmn/sim` 0.11.0, which lacks the hooks Showdown's new Champions code uses (`getRandomTarget` and others on `ModdedBattleScriptsData`). We replaced `mods/node_modules/@pkmn/sim` with a link to the `sim/` just built. That cleared 8 of the 12 errors.
2. **Two type imports the import doesn't add.** Showdown's `champions/scripts.ts` now uses `Move`, and `champions/rulesets.ts` uses `typeof import('../../../sim/team-validator').TeamValidator`. The import strips the `import(...)` part, leaving `typeof TeamValidator`, which TypeScript reads as the local constant of the same name. We added `Move` to the import line and rewrote the reference to `typeof import('@pkmn/sim').TeamValidator`.
3. **A new mod file, silently dropped.** Showdown's #12525 (2026-12-03) added `data/mods/championsregmb/abilities.ts`, which marks Aura Guard and Special Order `Future` in M-B. `pkmn/ps` has no such file, so the import skipped it. The only sign was one cyan `CHANGED` line among 174. We added it with [`add-regmb-abilities.cjs`](dev-468-proof/add-regmb-abilities.cjs). Without it, M-B's data would let Aura Guard through, and every check would still pass.

The one failing `@pkmn/mods` test is Showdown's new Champions National Dex format. It uses `Z-Move Clause`, which `pkmn/ps`'s hand-trimmed `sim/data/rulesets.ts` doesn't have. MyVGC doesn't read formats or rulesets, so this doesn't matter to us. A maintained build would still have to fix or skip it.

After the fixes, the built data matches Showdown's own `Dex` exactly. In-game entries (no `isNonstandard`):

| Mod | Species and forms | Moves | Items | Abilities |
|---|---|---|---|---|
| `champions` | 424 | 525 | 178 | 317 |
| `championsregmb` | 357 | 502 | 148 | 316 |

### What `packages/core` said about the M-D data

The packed tarballs were wired in through pnpm `overrides` (in a scratch copy, reverted). `champions.ts`, `pokedex-data.ts` and `legality.ts` were unchanged, and `pnpm --filter @myvgc/core typecheck` passed. `pkmn-mods.d.ts` would gain an `Abilities` line for `championsregmb`. It isn't needed at runtime, since `import * as` takes every export and the data is cast to `ModData`.

The 11 failing tests, each an intended signal about M-D's data rather than a build problem:

| Test | What it says |
|---|---|
| `calendar.test.ts`: champions holds M-D | The DEV-464 guard. `REGULATION_MODS` still maps M-C to `champions`. |
| `names-list.test.ts`: counts | 382 → 414 species and forms. |
| `names-list.test.ts`: every species has an ability | Tatsugiri-Curly/Droopy/Stretchy-Mega's only ability, Special Order, is `isNonstandard: "Future"` in Showdown's `champions` mod, while the species are tiered OU. An upstream inconsistency at `dd7a835c`. |
| `sprites.test.ts` | 32 new species and forms have no Sprite row (ADR 29). |
| `icons.test.ts` | 12 new held items, such as Heatranite and Latiasite, have no Item icon row (ADR 32). |
| `balance-corrections.test.ts` (2 tests) | Fixtures that assume Rock Slide's 30% flinch. M-D's Balance patch made it 20%. |
| `paste.test.ts` (2 tests) | The fixture "Incineroar @ Choice Specs" assumes Choice Specs isn't in Champions. M-D adds it. |
| `pokedex.test.ts`: size | The Pokédex is 81,792 bytes gzipped, over the 80,000 budget. |
| `pokedex.test.ts`: Fake Out | 44 → 46 learners. |

Any route that brings in M-D's data, `@pkmn`'s next release included, fails these same tests. They are the human steps from `docs/wiki/adding-a-regulation.md`, not a cost of option 3.

### What a maintained option 3 needs

1. **A pinned, patched `pkmn/ps`.** Either a fork, or a patch set applied over a pinned `pkmn/ps` commit: the 3 fixes above, plus a check that fails when Showdown has a `data/mods/champions*/` file that `mods/src` doesn't. That check would have caught fix 3.
2. **New version numbers.** The built packages still say `0.11.0`. The Data version (`packages/core/src/data-version.ts`), the device cache (ADR 17) and `auto-release.yml`'s data-bump detection all read the versions in `packages/core/package.json`. A self-built package must carry its own version, such as `0.11.0-showdown.dd7a835c`, or devices keep stale data.
3. **Somewhere to publish.** See "How the data reaches the image".
4. **A scheduled workflow** that runs the import on a Showdown commit that passes the half-landed rule, builds, tests (`npm test` in `dex` and `mods`, then `packages/core`), versions and publishes. About 4–5 minutes per run on GitHub's runners, judging by the timings above.

### How often `pkmn/ps`'s tooling broke

From `pkmn/ps`'s history since 2025-12-03:

- **12 imports.** 9 of them also changed hand-written files: `dex/index.ts` or `dex/types/index.d.ts` 6 times, `sim/data/rulesets.ts` 7 times, `sim/sim/dex.ts` 2 times and `sim/sim/dex-formats.ts` 3 times, the `import` script itself 3 times. Only 3 imports (2026-11-09, 2026-11-02, 2026-05-13) were pure regeneration.
- **8 commits to `import` or `build`**, 4 of them for Champions alone: "support Champions mod (#47)" (2026-05-13), "champions reg m-a support" (2026-06-18), "championsregma -> championsregmb" (2026-09-23) and "expand pkmn/mods coverage" (2026-10-25). Each new Champions mod needed hand-written `MOD_IMPORTS`, `MOD_OVERRIDDEN`, `index.ts` and `package.json` `exports` entries.

That's a hand step on roughly every new Regulation. A Regulation that gets its own mod, as M-C eventually will (`// TODO: Change to old mod`, DEV-464), adds a new subpath export to `@pkmn/mods`.

---

## Option 2: build the data from Showdown ourselves

### Reading Showdown through its own `Dex`, at build time

Reading Showdown's TypeScript data files directly would mean rebuilding what `@pkmn/dex` does: `inherit: true` merging, mod layering (`championsregmb` on `champions` on gen 9), aliases, text resolution, forme learnset inheritance. That is roughly `@pkmn/dex`'s 1,529 lines plus the parts of `import` that shape the data.

There's a much smaller way: at build time, run Showdown's own `node build` and ask its own `Dex` (`dist/sim/dex.js`) for each mod's data. The layering is then Showdown's own, and nothing of it is rebuilt. The prototype [`extract-from-showdown.cjs`](dev-468-proof/extract-from-showdown.cjs) does this in 45 lines:

- `Dex.mod('champions')` and `Dex.mod('championsregmb')`: `species.all()`, `moves.all()`, `items.all()`, `abilities.all()`, filtered to `exists && !isNonstandard`. This gives exactly the counts above.
- `dex.loadTextData()` for `desc` and `shortDesc`, per mod. Showdown resolves a mod's own text (the `champions:` keys in `data/text/*.ts`) through `resolveTextField` (`sim/dex.ts`).
- `dex.species.getLearnsetData(id)` per species. Showdown already merges forme and mod learnsets (since 42f591a33, 2026-02-17), so `champions.ts`'s hand-chained `modLearnsets` would go.
- `data/aliases.js` for name look-ups.

From a fresh clone: `npm ci --ignore-scripts` (330 packages) took 1.2 s with a warm cache, `node build` 1.5 s, and the extraction 0.26 s. The output for both mods is 1,361,147 bytes of JSON, 229,830 bytes gzipped, with learnsets as lists of move IDs. Trimming it to the fields core reads would make it smaller.

### What `packages/core` uses of `@pkmn/dex` today

Five files read the `Dex`: `champions.ts` (262 lines), `pokedex-data.ts` (218), `legality.ts` (107), `teamsheet-writer.ts` (species look-ups) and `balance-corrections.ts` (a local `ShowdownMove` interface). The surface:

- `Dex.mod(id, data)` for 2 mods; `species`, `moves`, `items`, `abilities` `.get(name)` (case- and punctuation-blind, following aliases) and `.all()`; `natures.get`.
- Every entry's `id`, `name`, `exists` and `isNonstandard`.
- Species: `baseSpecies`, `otherFormes`, `battleOnly`, `changesFrom`, `abilities`, `baseStats`, `types`, `weightkg`, `requiredItem`.
- Moves: `type`, `category`, `basePower`, `accuracy`, `pp`, `noPPBoosts`, `priority`, `target`, `flags.contact`, `secondary`/`secondaries` (for Balance corrections), `desc`, `shortDesc`.
- Items: `megaStone`, `desc`, `shortDesc`. Abilities: `desc`, `shortDesc`.
- Learnsets per mod.

The runtime replacement is a typed look-up over the committed JSON, with `toID` and aliases: about 250–400 lines with tests. The extractor, with checks that every field it reads exists and every mod in `REGULATION_MODS` exists, is about 200 lines. The rest of the 4–6 days is porting the 5 files, the Data version (from the Showdown commit instead of @pkmn's versions) and the workflow.

### How often Showdown changed what the extractor would read

From Showdown's history since 2025-12-03 (46 commits touched `sim/dex*.ts` or `sim/global-types.ts`). These would have broken or changed an extractor built on `Dex`:

- 2026-02-17 `42f591a33` "Remove hardcoding of formes inheriting learnsets": learnset semantics.
- 2026-05-18 `8f58c628f` "Descriptions: Put Champions in the main text files": where Champions text lives.
- 2026-08-22 `5e8ead64b` "Translated battle text": `desc` and `shortDesc` left the entries for `loadTextData`. The prototype first read 0/525 move descriptions until it switched to `loadTextData`.
- 2026-09-13 `92f01f8f7` "Migrate names translation keys ID->name".

That's about 4 a year. Each one makes the extractor throw or the core tests fail, so the bump PR fails and nothing ships. A direct reader of the raw `.ts` data files would also have met "Support inheritance of ability, item, and move conditions" (2026-03-19), "Overhaul tags and tag banning" (2026-06-23) and "Oxlint" (2026-10-18).

Showdown changes its Champions data often: 105 commits to `data/mods/champions*` since the mod arrived on 2026-04-10, about 3 a week. On 59 days in that time, at least one such commit landed.

---

## How the data reaches the image and self-hosters

The `Dockerfile` runs `pnpm install --frozen-lockfile --offline` and builds. Whatever `packages/core` resolves at build time is baked into the image, so self-hosters get it with `:latest` as today (ADR 34's scope). What differs is how the data gets into the repo.

| Route | Fits | Cost |
|---|---|---|
| **Our own public npm scope** (such as `@<scope>/pkmn-dex`, `@<scope>/pkmn-mods`) | Option 3 | Needs an npm account and an `NPM_TOKEN` secret. Renovate and ADR 34 keep working as they are; `renovate.json`, `auto-release.yml` and `data-version.ts` switch package names. Each run publishes about 14 MB (`@pkmn/dex` 4.9 MB plus `@pkmn/mods` 9.4 MB packed). |
| **GitHub Packages** (npm) | Option 3 | Installs need a token even for public packages, so every contributor and CI job needs auth. Worse than npmjs. |
| **Vendored tarballs in the repo** | Option 3 | 14.3 MB of binary per bump in git history. About 50 bumps a year comes to about 700 MB. Not recommended. |
| **Git dependency** | Option 3 | Built files aren't in `pkmn/ps`'s git, so it needs a fork with build output committed. Renovate can follow git digests. Heavier than npm. |
| **Generated JSON committed in `packages/core`** | Option 2 | About 1.4 MB raw now, less when trimmed. Each bump is a readable text diff. `auto-release.yml` must also treat a change to the generated file (or a pinned Showdown commit file) as a data bump. |

**Who opens the bump PR.** Renovate's hosted app can't run a build and commit its output (`postUpgradeTasks` needs self-hosted Renovate), so routes that commit generated files need a scheduled GitHub Actions workflow. A PR opened with the default `GITHUB_TOKEN` starts no workflows, so `check`, `smoke` and `risky-change-gate` would never run and auto-merge would hang. The workflow has to open the PR with a GitHub App token or a fine-grained PAT. With the npm-scope route, the workflow only publishes and Renovate opens the PR, as ADR 34 has it.

**Risky paths.** The new workflow lives in `.github/`, so adding or changing it goes through the risky-path gate once. Bump PRs that touch only `packages/core` stay outside the gate, as today.

## Licences

- **Showdown**: MIT, "Copyright (c) 2011-2026 Guangcong Luo and other contributors" (`LICENSE`, `package.json`).
- **`pkmn/ps`**: MIT, "Copyright (c) 2020-2026 pkmn contributors". `mods/LICENSE` keeps Showdown's MIT notice.
- MIT allows redistributing modified, built copies inside our AGPL-3.0 image if the copyright and permission notice go with them. npm packages carry their `LICENSE` in `node_modules`, so the npm-scope route needs nothing more. For committed generated files, put Showdown's `LICENSE` next to them, and keep the notice in the built server bundle (the API bundle is built from core).
- The game data is Nintendo / Creatures / GAME FREAK / The Pokémon Company's IP either way (`pokemon-champions-data.md`). Neither option changes that.

## Half-landed Regulations

M-D's landing in Showdown, from `git log` on the Champions data paths:

- First commit: `273d6e767` "Implement Champions v1.3.0 data", 2026-12-02 07:59 UTC.
- At least 16 commits on those paths by `dd7a835c`, 2026-12-03 06:33 UTC: about 22.5 hours. They include "Fix build" (`e36af11a2`), "Fix lint", "Rock Slide description should be 20% to flinch" (2026-12-03 04:10 UTC), and "Preserve Regulation M-B" (`dd7a835c`), which rewrote M-B's mod 22.5 hours in.
- GitHub's check runs: `d5a4a8f1e` (the Balance patch) **failed** `build (22.x)`. `e36af11a2` ("Fix build") has **no** check run, because only the head of each push is built. `dd7a835c` **passed**.
- At `dd7a835c`, Showdown's own data still has Tatsugiri's Megas tiered OU while their only ability is `Future`.

A rule that would have held this back:

1. Consider only a Showdown commit whose own `build` check run succeeded. Not every commit has one, so pick the newest commit that does.
2. Require no commit to `data/mods/champions*`, `data/{pokedex,moves,items,abilities,learnsets}.ts` or `data/text/` for **12–24 hours** after it. On M-D, a 12-hour rule would not have picked `dd7a835c` until at least 2026-12-03 18:33 UTC, about 34.5 hours after the first commit, assuming nothing more lands.
3. Keep `packages/core`'s tests as the last guard. Today they stop the bump on the Special Order inconsistency and on the M-D-to-`champions` mapping (DEV-464).

A quiet period trades away part of the 24-hour target. Showdown's last commits on a Regulation are often small fixes, so a 12-hour window costs at most about 12 hours.

## Effort and risk in numbers

| | Option 3 | Option 2 |
|---|---|---|
| Build effort | 2–3 days | 4–6 days |
| Code owned | Patches over 1,344 lines of third-party tooling, plus a workflow (~100 lines) | ~200-line extractor, ~250–400-line look-up layer, a workflow (~100 lines) |
| Runtime per bump | ~4–5 min | ~30 s |
| Expected failed bumps a year | ~4–8 (each new Regulation, plus Showdown sim refactors) | ~4 (Showdown `Dex` API changes) |
| Fix time per failure | 0.5–2 h, and needs `pkmn/ps`'s internals | 1–2 h, in our own code |
| Silent-failure risk | **High**: the import skips new mod files without failing (seen today) | **Low**: data comes from Showdown's own `Dex`, and the extractor can check the mod list |
| Dependence on a third party | Still on `pkmn/ps`'s tooling, and on rebasing our patches when it changes | Only on Showdown's `Dex` API |
| Change to `packages/core` | None (a version rename) | 5 files ported |
| Package and image size | Unchanged (whole `@pkmn/mods`, 9.4 MB packed) | Smaller (Champions only) |

## Sources

- `smogon/pokemon-showdown` at `dd7a835c`: `LICENSE`, `sim/dex.ts` (`loadTextData`, `resolveTextField`), `data/mods/champions/`, `data/mods/championsregmb/`, `data/abilities.ts` (Special Order, Aura Guard), commits cited by SHA above. Check runs: `gh api repos/smogon/pokemon-showdown/commits/<sha>/check-runs`.
- `pkmn/ps` at `844023ce`: `import` (lines 14–17, 156–310, 493, 728, 815–834), `build`, `dex/index.ts`, `dex/types/index.d.ts`, `dex/package.json`, `mods/package.json`, `LICENSE`, `mods/LICENSE`, commits cited by SHA above.
- npm registry: `pokemon-showdown`'s last publish is 0.11.11 (2026-07-28), so the npm package is no source for timely data. `@pkmn/dex`'s last is 0.11.0 (2026-11-09).
- This repo at `f6c269c`: `packages/core/src/{champions,pokedex-data,legality,teamsheet-writer,balance-corrections,data-version}.ts`, `packages/core/src/pkmn-mods.d.ts`, `renovate.json`, `.github/workflows/{auto-release,risky-change-gate}.yml`, `Dockerfile`, `docs/adr/0012-champions-only.md`, `docs/adr/0034-pokemon-data-updates-and-releases-itself.md`.
