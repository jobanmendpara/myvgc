# How soon @pkmn publishes Showdown's Champions changes to npm

Researched 2026-11-30 for MyVGC, for [DEV-364](https://linear.app/mendpara/issue/DEV-364) (map [DEV-363](https://linear.app/mendpara/issue/DEV-363), "Balance patches reach MyVGC automatically").

## Sources

All primary:

- **`pkmn/ps`** on GitHub: its commit history, the [`import`](https://github.com/pkmn/ps/blob/main/import) and [`publish`](https://github.com/pkmn/ps/blob/main/publish) scripts, [`FAQ.md`](https://github.com/pkmn/ps/blob/main/FAQ.md), [`CONTRIBUTING.md`](https://github.com/pkmn/ps/blob/main/CONTRIBUTING.md) and [`.github/workflows`](https://github.com/pkmn/ps/tree/main/.github/workflows).
- **`smogon/pokemon-showdown`** on GitHub: commits touching `data/mods/champions` and `data/mods/championsregmb`, and the compare API to check which commits each import contains.
- **npm registry**: `npm view @pkmn/mods time`, `npm view @pkmn/dex time`, and `dist-tags` for both.
- **The published tarballs** of `@pkmn/dex`, `@pkmn/mods` and `@pkmn/dex-types` at 0.10.13 and 0.11.0, unpacked with `npm pack` and compared with `diff -r`.

## Summary

- **Publishing is by hand.** A maintainer runs the `import` script against a Showdown commit, fixes what breaks, runs the tests and publishes. No workflow publishes to npm. The only workflow in `pkmn/ps` runs tests.
- **The lag is "until the next import", which is irregular.** Once an import happens, npm has it within hours to two days. But a Champions change waits for the next import. Observed waits run from **about 10 hours to 49 days**. From 2026-06-18 to 2026-10-28 there was no import at all, despite 46 Champions commits in Showdown.
- **Right now four Champions changes are unpublished.** The last import (0.11.0) took Showdown as of 2026-11-09. Showdown has since changed the Champions mod on 2026-11-15, 11-25 and 11-27 (twice). None of that is on npm as of 2026-11-30.
- **The stated policy** is to release at worst monthly and aim for weekly. The June–October gap broke that.
- **There is no faster supported channel.** npm has only a `latest` tag: no nightly, `next` or prerelease. The supported way to get data sooner is to ask for a one-off release (GitHub issue or the pkmn Discord). Building from Showdown's repo means running `pkmn/ps`'s own `import`, which its author calls fragile.
- **0.11.0 does not break `packages/core`.** The Champions mod files in `@pkmn/mods` are byte-identical between 0.10.13 and 0.11.0. The changes are a looser `ModData` type, a new `Scripts.gen` field, a renamed Random Battle format and one `gen9dlc1` learnset fix. `champions.ts` already casts through `unknown` and loads `champions` before `championsregmb`, which is what 0.11.0's README now asks for.

## 1. How publishing works

| Claim | Source |
|---|---|
| The only GitHub workflow is `Tests` (`test.yml`). It runs `npm install` and `npm run test:integration` on push and PR. Nothing publishes to npm. | [`.github/workflows/test.yml`](https://github.com/pkmn/ps/blob/main/.github/workflows/test.yml) |
| The `publish` script does not publish to npm. It builds demos and pushes them to the `gh-pages` branch. "This should generally be run whenever new packages are released." | [`publish`](https://github.com/pkmn/ps/blob/main/publish), [`CONTRIBUTING.md`](https://github.com/pkmn/ps/blob/main/CONTRIBUTING.md) |
| The `import` script syncs the vendored Showdown submodule and generates parts of `@pkmn/sim`, `@pkmn/mods`, `@pkmn/randoms` and `@pkmn/dex`. Its header says to "assume that whenever you run this script everything is broken unless `npm test:integration` and manual inspection suggests otherwise". | [`import`](https://github.com/pkmn/ps/blob/main/import) |
| Each import lands as a commit titled `Import smogon/pokemon-showdown@<sha>`, followed by a version bump. | `pkmn/ps` commit history |
| "`pkmn/ps`'s SLO is to update at *worst* once a month, but will aim to release approximately weekly." A release is cut when "a sufficient quantity and quality of changes have landed to justify the overhead". | [`FAQ.md`](https://github.com/pkmn/ps/blob/main/FAQ.md) |
| "If your project has a particular need for a one-off import and release to be cut to capture specific functionality or data, please open an issue or reach out on Discord to request one." | [`FAQ.md`](https://github.com/pkmn/ps/blob/main/FAQ.md) |
| `@pkmn/dex` and `@pkmn/mods` have only the `latest` dist-tag (0.11.0). | `npm view @pkmn/mods dist-tags`, `npm view @pkmn/dex dist-tags` |

## 2. Past releases against the Showdown commits they include

Times are UTC. "Import" is the `pkmn/ps` commit; "Showdown head" is the commit it imported. `@pkmn/mods` publish times are a few minutes after `@pkmn/dex`'s.

| npm version | Published (`@pkmn/dex`) | Import commit | Showdown head (date) | Showdown head → npm | Champions changes it brought |
|---|---|---|---|---|---|
| 0.10.11 | 2026-06-18 23:03 | [`41b6882`](https://github.com/pkmn/ps/commit/41b6882aac) | [`755f4665`](https://github.com/smogon/pokemon-showdown/commit/755f4665) (06-17 23:14) | ~24 h | Up to [`9e03ca09`](https://github.com/smogon/pokemon-showdown/commit/9e03ca09) "Fix missing signature moves" (06-17 17:28): ~30 h |
| 0.10.12 | 2026-10-28 22:56 | [`b7a3605`](https://github.com/pkmn/ps/commit/b7a3605d24) | [`b354a81f`](https://github.com/smogon/pokemon-showdown/commit/b354a81f) (10-26 14:10) | ~2.4 days | 46 Champions commits since 06-18. Oldest notable: [`812501ed`](https://github.com/smogon/pokemon-showdown/commit/812501ed) "Add Champions Regulation M-C" (09-09): **49 days**. Newest: [`b19c6f7a`](https://github.com/smogon/pokemon-showdown/commit/b19c6f7a) (10-21): 7 days |
| 0.10.13 | 2026-11-03 00:13 | [`81d63e3`](https://github.com/pkmn/ps/commit/81d63e3861) | [`035c1a1f`](https://github.com/smogon/pokemon-showdown/commit/035c1a1f) (11-02 14:22) | ~10 h | [`cbdc8519`](https://github.com/smogon/pokemon-showdown/commit/cbdc8519) Sneasler to Ubers (10-27): ~6.9 days. [`b5eb94aa`](https://github.com/smogon/pokemon-showdown/commit/b5eb94aa) Doubles OU bans Archaludon (11-02 13:37): **~10.5 h** |
| 0.10.14 | 2026-11-05 21:32 | [`a557f80`](https://github.com/pkmn/ps/commit/a557f80d86) | [`16db150a`](https://github.com/smogon/pokemon-showdown/commit/16db150a) (11-04 06:08) | ~1.6 days | None. No Champions mod commits between 11-02 and 11-04 |
| 0.10.15 | 2026-11-05 23:40 | [`92ef13c`](https://github.com/pkmn/ps/commit/92ef13cc7c) "improve champions handling" | (no import) | n/a | None from Showdown. `pkmn/ps`'s own fix: `Scripts.gen` and the `ModData` type (section 4) |
| 0.11.0 | 2026-11-09 20:18 | [`2316008`](https://github.com/pkmn/ps/commit/2316008ce2) | [`a78551b0`](https://github.com/smogon/pokemon-showdown/commit/a78551b0) (11-09 13:43) | ~6.5 h | None. No Champions mod commits between 11-04 and 11-09 |

Containment was checked with GitHub's compare API (`b354a81f...cbdc8519` is "ahead", so Sneasler missed 0.10.12; `035c1a1f...cbdc8519` and `035c1a1f...b5eb94aa` are "behind", so both are in 0.10.13).

So the 0.10.14–0.11.0 burst on 11-05 to 11-09 carried **no new Champions data**. The last Champions data change on npm is the Archaludon ban in 0.10.13.

### Waiting now (as of 2026-11-30)

These Showdown commits are after `a78551b0` (compare API: "ahead") and no import has happened since 2026-11-09:

| Showdown commit | Date | Change |
|---|---|---|
| [`41ba4797`](https://github.com/smogon/pokemon-showdown/commit/41ba4797) | 11-15 | Champions: Disable Last Resort if it can't be used |
| [`b3131aec`](https://github.com/smogon/pokemon-showdown/commit/b3131aec) | 11-25 | Implement Champions National Dex |
| [`e58c6f97`](https://github.com/smogon/pokemon-showdown/commit/e58c6f97) | 11-27 | Champions National Dex: First wave of quickbans |
| [`c4ada667`](https://github.com/smogon/pokemon-showdown/commit/c4ada667) | 11-27 | Champions: Move Genesect formes to OU |

`pkmn/ps` has had commits since (11-26 and 11-30, client and sets fixes), but no import.

## 3. Getting the data sooner

| Option | Finding |
|---|---|
| Nightly or prerelease npm tag | None. Only `latest`. |
| Ask for a release | Supported by the FAQ: open an issue on `pkmn/ps` or ask on the pkmn Discord. |
| Showdown's own `pokemon-showdown` npm package | Published by a workflow ([`publish.yml`](https://github.com/smogon/pokemon-showdown/blob/master/.github/workflows/publish.yml)) only when `package.json`'s version changes. Last release 0.11.11 on 2026-07-28. Slower than `@pkmn`, and it is the whole simulator, not `@pkmn/dex`'s data shape. |
| Build from Showdown's repo | Possible only by running `pkmn/ps`'s `import` against a newer Showdown commit (vendored as a git submodule). The script's own header calls it fragile and expects manual fixes. Not a supported consumer path. |

## 4. What 0.11.0 changes against 0.10.13, and whether it breaks `packages/core`

`diff -r` of the unpacked tarballs:

| Package | What changed |
|---|---|
| `@pkmn/mods` | `build/champions/*` and `build/championsregmb/*` are **identical**. Only `build/gen9dlc1/*` changed (Acupressure removed from three learnsets), plus README and version numbers. |
| `@pkmn/dex-types` | `ModData`'s `Scripts` went from `{inherit: GenID}` to `{gen?: GenerationNum; inherit?: ID}`. |
| `@pkmn/dex` | `ModdedDex` reads `Scripts.gen` first, then falls back to parsing the generation from `inherit` or the mod ID. The format `[Gen 9] Random Tandem` (`randtand`) became `[Gen 9] Resetmons Random Battle` (`reset`). A no-op line in `Item`'s constructor was removed. |
| `@pkmn/mods` README | New note: a mod that inherits from another non-base mod (`championsregmb` from `champions`) "require[s] the parent mod to be loaded via `Dex.mod` first". |

Effect on `packages/core/src/champions.ts`:

- **Types.** Both mods are passed as `championsMod as unknown as ModData`, and `pkmn-mods.d.ts` types `Scripts` as `unknown`. The looser `ModData` cannot fail to typecheck there.
- **Generation.** `champions` has `Scripts.gen: 9` and no `inherit`; `championsregmb` has `inherit: 'champions', gen: 9`. Under 0.10.13 both parsed to `NaN` and fell back to 9. Under 0.11.0 both read 9 from `gen`. Same result.
- **Load order.** `champions.ts` calls `Dex.mod('champions', …)` before `Dex.mod('championsregmb', …)`, as the new README note asks.
- **Data.** Champions data is unchanged, so names, learnsets and legality read the same.

Nothing in 0.11.0 should break `packages/core`. Upgrading still runs the core tests, since the version is pinned (ADR 12).

## What this means for the map

A balance patch reaches `@pkmn` on npm only when a maintainer next imports Showdown. That has been anywhere from the same day to seven weeks. A bot that bumps MyVGC's pinned `@pkmn` versions will follow `@pkmn`'s rhythm, not Showdown's. To be faster than that, MyVGC would need to read Showdown's data another way, or ask `pkmn/ps` for a release when a patch lands.
