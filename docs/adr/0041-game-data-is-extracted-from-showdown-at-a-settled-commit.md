# 41. Game data is extracted from Showdown at a settled commit

Date: 2026-12-03
Status: Accepted (DEV-463, DEV-476). Amends ADR 12 (its source of Pokémon data), ADR 34, ADR 36 and ADR 40.

## Context
MyVGC reads Pokémon Champions' data from Showdown through exact pins of `@pkmn/dex` and `@pkmn/mods` (ADR 12), bumped by Renovate (ADR 34). @pkmn publishes by hand, 10 hours to 49 days after Showdown changes its data (DEV-364), and it still hasn't published Regulation M-D. Balance corrections (ADR 36) and Regulation corrections (ADR 40) bridge part of that wait, by hand, for numbers and removals only. A new Regulation's species, moves, items and learnsets can't arrive until @pkmn publishes them.

Showdown's `master` (smogon/pokemon-showdown, MIT) is the earliest source that can be reused (DEV-467). `docs/research/champions-data-sourcing.md` compares four routes to it, measured against M-D's data (DEV-468, DEV-469):

1. Keep @pkmn, with Balance corrections: no day 1.
2. Extract each Regulation's data from Showdown's own `Dex` into committed JSON.
3. Build `@pkmn/dex` and `@pkmn/mods` ourselves from pkmn/ps: needed 3 hand fixes on M-D, one of them a mod file the import dropped without a word.
4. Keep @pkmn and layer a generated Showdown overlay while it lags: since @pkmn has lagged every Regulation so far, the overlay would be in place for every Regulation's first days, with two sources and two pins.

ADR 36's context ruled out reading Showdown's Champions mod directly, by vendoring or building it, on its importer author's account that this is fragile. This ADR revisits that ruling. The fragility lies in copying the mod's files and pkmn/ps's import rules, which route 3 does and route 2 doesn't: route 2 asks Showdown's own `Dex` for the finished data, and when that API changes the extractor fails closed.

## Decision
- **Source.** Each Regulation's data is extracted from Showdown's own `Dex` at a pinned commit into JSON committed in `packages/core`. `@pkmn/dex` and `@pkmn/mods` are dropped. This replaces ADR 12's source; the rest of ADR 12 (Champions only, pinned exactly) stands.
- **Why route 2.** Showdown's `Dex` does the mod layering, text resolution and form learnsets, so we copy none of its rules. There is one source and one pin. When Showdown changes its `Dex` API, the extractor throws or core's tests fail, and nothing ships. Each bump is a readable JSON diff.
- **No hidden second source.** @pkmn stops being a source of data. If the port keeps `@pkmn/dex`'s look-up code (its `Dex.mod` fed the extracted tables), no field may fall back to @pkmn's bundled data.
- **Settle rule.** A bump takes the newest Showdown commit whose own `build` check passed, followed by 6 hours with no commit to `data/mods/champions*`, `data/{pokedex,moves,items,abilities,learnsets,formats-data}.ts` or `data/text/`. `packages/core`'s tests are the last guard. Replayed on M-D, this opens bumps at +14 h, +23 h and +34.5 h; M-D's data leaks into M-B's legality until the third, which warns only on past M-B Teams. That is accepted.
- **Regulations without their own mod.** A Regulation that Showdown folds into another mod stays frozen at the last commit where its data was right, and follows its own mod once Showdown gives it one. M-C is frozen at `a78551b0`, the commit @pkmn 0.11.0 imported. A Regulation with its own mod, such as M-B's `championsregmb`, follows the pin.
- **Bumps.** A scheduled workflow applies the settle rule, regenerates the JSON and opens the PR through a GitHub App of our own: Renovate's hosted app can't run a build, and a PR opened with `GITHUB_TOKEN` starts no checks. The PR auto-merges on the required checks and releases on merge. This amends ADR 34: a Data bump is now a change to the Showdown pin, not to @pkmn's versions, and Renovate's @pkmn rule goes.
- **Corrections stay.** Balance corrections (ADR 36) and Regulation corrections (ADR 40) keep their tables and their expiry tests, checked against the extracted JSON instead of @pkmn. This amends both: "before @pkmn publishes" becomes "before the Data bump that brings it", **from** is what the extracted data has now, and the expiry messages name the extracted data rather than @pkmn. ADR 36's "ask @pkmn first" no longer applies.
- **Data version.** The Showdown commit plus the Balance corrections' hash, such as `a78551b0+1a2b3c4d`. Regulation corrections stay out of it (ADR 40).
- **Licence.** Showdown's MIT `LICENSE` sits beside the generated files.
- **Still human work.** A new Regulation's mod mapping, rule changes in `legality.ts` and their tests stay a person's PR (`adding-a-regulation.md`).

## Consequences
- A new Regulation's or Balance patch's data can reach a bump PR within about a day of Showdown, instead of whenever @pkmn next imports. For M-D, the first bump would have opened at about +14 h, carrying its species, moves, items, learnsets and Balance patch.
- We own an extractor, a look-up layer in `packages/core` over the extracted JSON, and the bump workflow (in `.github/`, a risky path). Expect about 4 failed bumps a year from Showdown `Dex` API changes, each failing closed.
- The 6-hour quiet period can ship in-between data for a past Regulation for about a day. A 12-hour period would have shipped none on M-D, but only once, at +40.5 h.
- Balance corrections and Regulation corrections become rare: they are needed only where Showdown itself is slow.
- The image carries only Champions' data, so it gets smaller.
- A frozen Regulation's data never changes by itself; a fix to it is a person's PR.
- The work is split into DEV-479 (extractor), DEV-480 (port `packages/core`, update the glossary's Data bump and Data version) and DEV-481 (scheduled bump). Until DEV-480 merges, ADRs 12, 34, 36 and 40 describe the code on `main`.
