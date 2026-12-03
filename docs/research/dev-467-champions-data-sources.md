# Champions game data: which outside sources carry it, how soon, on what terms

Researched 2026-12-03 for MyVGC, for [DEV-467](https://linear.app/mendpara/issue/DEV-467) (map [DEV-465](https://linear.app/mendpara/issue/DEV-465), "How MyVGC sources Champions game data"). It builds on [DEV-262](https://linear.app/mendpara/issue/DEV-262) (which source has Champions-accurate details; `research/champions-pokedex-data`) and [DEV-364](https://linear.app/mendpara/issue/DEV-364) (`@pkmn` publish lag; `research/pkmn-publish-lag`), and does not redo them.

## Sources read

Primary unless marked:

- **`smogon/pokemon-showdown`** through `gh api`: commit history of `data/mods/champions`, `data/mods/championsregmb` and `data/mods/championsregma` (deleted 2026-09-09), per-commit stats and files, the check runs (`build (22.x)`) on each commit, the PRs #12114, #12475, #12513, #12515, #12516 and #12525 with their commits, tags and releases, `config/formats.ts` at master (2026-12-03).
- **`pkmn/ps`** commit history through `gh api`, and the npm registry (`registry.npmjs.org`) for `@pkmn/dex`, `@pkmn/mods`, `@pkmn/data`, `pokemon-showdown` and `@smogon/calc`.
- **PokeAPI**: `PokeAPI/pokeapi` PRs and commits, `PokeAPI/api-data` commits, and the live API (`/pokedex/champions`, `/version-group/champions`, `/pokemon/<name>`, `/move/rock-slide`, the `x-pokeapi-deploy-date` header).
- **Bulbapedia**: the MediaWiki revision API for "Regulation Set M-C", "Regulation Set M-D" and "Rock Slide (move)".
- **Serebii**: the front page news (2026-12-02 entry with edit times) and the September 2026 news archive (2026-09-09 entry with edit times).
- **Official**: the Pokémon HOME news page [877](https://news.pokemon-home.com/en/page/877.html) (the December 2026 balance adjustments).
- **Pikalytics** (front page, a Reg M-D Pokédex page) and **Champions Lab** (front page, `/meta`, `/about`, `/terms`).
- **GitHub search** for community datasets: `otterlyclueless/pokemon-champions-data`.
- [secondary] Publication date of the balance announcement (2026-11-18): [My Nintendo News](https://mynintendonews.com/2026/11/18/pokemon-champions-balance-update-planned-for-2nd-december-patch-notes/), [GGRecon](https://www.ggrecon.com/articles/pokemon-champions-balance-patch-december-2/). It matches the date Showdown opened its PR from that page (2026-11-18 19:45 UTC).

Times are UTC. A Regulation goes live at 02:00 UTC on its start day (Serebii and the official schedule: "until … 01:59 UTC"); MyVGC's start dates are in `apps/api/drizzle/0020_calendar.sql` (M-A 2026-04-08, M-B 06-17, M-C 09-09, M-D 12-02).

## Summary

- **Nothing machine-readable and reusable beats Showdown.** Showdown's `master` had each Regulation's core data 5.5 to 21 hours after go-live (M-A: about 3 days, at the game's launch). Serebii and Bulbapedia had lists first (Serebii 14 minutes to 1.5 hours, Bulbapedia 1.5 hours), but as HTML with no reuse licence. PokeAPI lags or never gets there: it has no M-C or M-D learnsets and no Champions move changes.
- **The official announcement beats everyone for a Balance patch.** Pokémon published the December 2026 balance adjustments (before → after numbers for moves, movepools, two abilities) on 2026-11-18, two weeks before they went live on 2026-12-02. Showdown implemented them in an open PR (#12475) the same day and merged it 6 hours after go-live. A new Regulation's roster is announced about a week ahead (M-D on 2026-11-25), but new species' movepools, Mega abilities and other data appear only with the game update.
- **Showdown lands a Regulation in a burst, then trickles fixes for days.** M-D: about 13 Champions commits over about 22.5 hours (07:59 on 12-02 to 06:33 on 12-03), two of them with a red build. M-B: core in 6 hours, fixes for 4 days. There is no completeness signal: no tag, no release, no release note; `master`'s CI build is often red between commits; `pokemon-showdown` on npm was last published 2026-07-28.
- **`@pkmn` is the slow link.** Still 0.11.0 (Showdown as of 2026-11-09). M-C reached npm after 49 days; M-D is not on npm on 2026-12-03 (DEV-364).
- **Pikalytics and Champions Lab are usage sites, not data sources.** Pikalytics' M-D usage comes from Showdown's ladder (open on 12-02 after Showdown's M-D commit) and Limitless tournaments. Champions Lab hand-curates ("data curation"), names no data source and forbids scraping. On 2026-12-02 both could show M-D's roster because it was announced on 2026-11-25 and Showdown had M-D formats from 07:59.
- **Licences.** Only Showdown and `@pkmn` (MIT) and PokeAPI (BSD-3-Clause plus a fair-use policy) can be shipped or fetched by a self-hosted MIT app. Serebii (© Serebii.net), Bulbapedia (CC BY-NC-SA 2.5), Champions Lab (ToS: no automated scraping, non-commercial) and Pikalytics (no stated terms, no API) can't. Game text and numbers are TPC's IP in every case.

## 1. Sources at a glance

| Source | Covers for Champions | Accuracy for Champions | Shape | Licence and terms | Lag after go-live |
|---|---|---|---|---|---|
| Showdown `data/mods/champions*` + base `data/*.ts`, `data/text/*` | Species (via base Gen 9 + `formats-data` legality), moves, items, abilities, learnsets, per-Regulation legality (formats), descriptions | Best available; the Champions mod overrides numbers (DEV-262). Text can lag numbers (Rock Slide's description fixed 26 h after its number) | TypeScript source files; mod layout changes per Regulation (M-A's mod kept, then deleted; M-C now shares `champions` with M-D) | MIT | 5.5–21 h for a Regulation's core, 6 h for the Dec 2026 Balance patch; fixes for days after |
| `@pkmn/dex` + `@pkmn/mods` (npm) | Same as Showdown, repackaged | Same as Showdown at the imported commit | Typed packages, semver | MIT | Showdown's lag plus "until the next import": 10 h to 49 days; M-D not yet (DEV-364) |
| `pokemon-showdown` (npm) | The whole simulator | Same as Showdown at publish | Package, published on version bump only | MIT | Last 0.11.11 on 2026-07-28: no M-C, no M-D |
| PokeAPI | Champions Pokédex (254 species), version group, Mega abilities, learnsets for the original roster only | No Champions move changes (Rock Slide still 90%/30%), no M-C or M-D learnsets (Baxcalibur, Heatran: 0 Champions moves) | REST/GraphQL API, CSVs in repo | BSD-3-Clause + fair-use policy | Pokédex for M-D: 11 h (deployed 12-02 13:18). Learnsets: v1.0 77 days, M-B 34 days, M-C/M-D never yet |
| Serebii | Available Pokémon, Regulation, items, moves, abilities, Pokédex movepools, patch notes | Good; DEV-262 found it matches Showdown | HTML only | © Serebii.net, no reuse licence | Lists 14 min (M-D) / 1.5 h (M-C); movepools about 5 h |
| Bulbapedia | Regulation pages, learnset pages, move pages | Lists fast; move pages slow (Rock Slide not updated on 12-03) | Wiki HTML / MediaWiki API (wikitext) | CC BY-NC-SA 2.5 (NonCommercial) | Regulation page 1.5 h (both M-C and M-D) |
| Official (Pokémon HOME news, press) | Balance patch numbers (changed entries only), Regulation dates and headline additions | Authoritative but partial; prose, not data | HTML page | TPC copyright | **Ahead**: Balance patch 14 days early; Regulation roster about 7 days early |
| Pikalytics | Usage, teams, spreads; base stats shown | Usage only; not a game data source | HTML (no API, no terms) | None stated | Usage from Showdown ladder and Limitless |
| Champions Lab | Roster, usage, team builder | Hand-curated; source not named | HTML | ToS: no automated scraping, personal non-commercial use | Had M-D roster on 12-02 ("Last updated 02/12/2026") |
| `otterlyclueless/pokemon-champions-data` (GitHub) | Base stats, moves, abilities, items, learnsets for 258 entries | Built from Showdown, checked against Serebii | JSON in repo | `NOASSERTION` on GitHub; README asks CC BY 4.0 credit | Abandoned: last push 2026-04-16 |
| Game datamine | Everything | Ground truth | None public | TPC IP | Showdown's v1.3.0 commit credits a contributor "for the data"; no public dump found |

## 2. Lag per Regulation and Balance patch

### M-A (game launch, 2026-04-08)

| Source | Had it | Lag |
|---|---|---|
| Showdown | [`b555f4d8`](https://github.com/smogon/pokemon-showdown/commit/b555f4d8) "Implement Champions (#11910)", 2026-04-11 02:29, +21,499 lines, green build | about 3 days |
| Showdown fixes | about 20 Champions commits 04-11 to 04-21 (learnsets of forms, validation, Spell Tag, Mega Stones) | ongoing for weeks |
| PokeAPI | PR #1480 "Add Pokemon Champions and New Mega Abilities" merged 04-10; learnsets PR #1532 merged 06-24 | 2 days (dex); 77 days (learnsets) |
| `@pkmn` | (before DEV-364's window) | — |

### M-B and game version 1.1.0 (2026-06-17)

| Source | Had it | Lag |
|---|---|---|
| Showdown | [`befbaac7`](https://github.com/smogon/pokemon-showdown/commit/befbaac7) new learnsets 17:20; [`9e03ca09`](https://github.com/smogon/pokemon-showdown/commit/9e03ca09) signature moves 17:28; [`665f507b`](https://github.com/smogon/pokemon-showdown/commit/665f507b) "Implement 1.1.0 changes" (#12114, opened 05:08 "Still waiting on personal data and learnsets") 23:10, green | 15–21 h |
| Showdown fixes | Wise Glasses (06-19), Meowstic learnset (06-19), Double Shock and Revival Blessing marked Past (06-21) | complete after about 4 days |
| PokeAPI | PRs #1559/#1560 (new Megas' abilities, new Pokémon) merged 06-23; M-B learnsets #1611 merged 07-21 | 6 days; 34 days |
| `@pkmn` | 0.10.11 on 06-18 23:03 | about 2 days |

### M-C and game version 1.2 (2026-09-09)

| Source | Had it | Lag |
|---|---|---|
| Serebii | Available Pokémon and M-C at 03:24; items 03:30; moves 03:44; abilities 03:56; Pokédex movepools 06:08; attacks 06:39 | 1.5–4.5 h |
| Bulbapedia | "Regulation Set M-C" eligible Pokémon edited 03:31 (page drafted from 09-04) | 1.5 h |
| Showdown | [`812501ed`](https://github.com/smogon/pokemon-showdown/commit/812501ed) "Add Champions Regulation M-C" 07:32, +3,204 −726, green | 5.5 h |
| Showdown fixes | learnsets (Meteor Assault, 09-10), Run Away, Double Shock punch flag (09-10) | complete after about 2 days |
| PokeAPI | PR #1664 (Mega Z abilities) merged 09-02, **before** go-live, from the announcement; PR #1672 (new Pokémon, Mega abilities) merged 09-10 01:13; no M-C learnsets as of 12-03 | 1 day; learnsets never |
| `@pkmn` | 0.10.12 on 10-28 | 49 days |

### M-D, game version 1.3.0 and the December 2026 Balance patch (2026-12-02)

The Balance patch was announced on 2026-11-18 ([Pokémon HOME news 877](https://news.pokemon-home.com/en/page/877.html): "Screech: 85% → 100% accuracy", "Rock Slide: 90% → 95% accuracy, 30% → 20% chance to make targets flinch", movepool additions, Flash Fire and Stalwart; "applied to battles in all regulations"). M-D's dates and headline Pokémon were announced 2026-11-25 (Serebii, 02:00); Bulbapedia drafted its M-D page the same day.

| Source | Had it | Lag |
|---|---|---|
| Official | Balance numbers 11-18; roster headlines 11-25 | **−14 days / −7 days** (partial) |
| Showdown PR | [#12475](https://github.com/smogon/pokemon-showdown/pull/12475) opened 11-18 19:45 with the balance numbers, commits to 11-23, unmerged | −14 days, on a branch |
| Serebii | Available Pokémon and M-D 02:14; items, moves 02:36; Mega abilities 02:53; abilities 03:11; Pokédex movepools 07:08 | 14 min – 5 h |
| Bulbapedia | M-D page edits 03:37 and 04:10; Rock Slide's page not updated as of 12-03 | 1.5 h (lists); >1 day (moves) |
| Showdown | [`273d6e76`](https://github.com/smogon/pokemon-showdown/commit/273d6e76) "Implement Champions v1.3.0 data" 07:59 (pushed straight to `master`, "A big thank you to @lusamine for the data!"), green; [`d5a4a8f1`](https://github.com/smogon/pokemon-showdown/commit/d5a4a8f1) balance changes 08:04, **red** | 6 h |
| Showdown fixes | see section 3 | about 22.5 h to the last one seen |
| PokeAPI | PR #1740 (M-D abilities and available Pokémon) opened 04:09, merged 13:16; live API deployed 13:18 (`x-pokeapi-deploy-date`), `/pokedex/champions` has Heatran, Dondozo, Tatsugiri; no M-D learnsets; Rock Slide unchanged | 11 h (dex); never (moves, learnsets) |
| Champions Lab | Front page lists Heatran, Dondozo, Tatsugiri as "Newly usable this season", "Last updated 02/12/2026" | same day |
| Pikalytics | `gen9championsvgc2026regmd` pages with usage (Heatran: Water Compaction 82%) | from Showdown's ladder, after 07:59 |
| `@pkmn` | Not published (0.11.0 is Showdown of 11-09; no import since) | >1 day and counting |

### The Balance patches so far

The December 2026 one is the first Balance patch announced as such; earlier changes to existing moves came inside version updates (1.1.0 with M-B: PP, power and text changes; 1.2 with M-C: Politoed, Archaludon learnsets, Wish and Strength Sap PP 12 → 8, per Serebii). Showdown carried each in the Regulation's commits above, so their lag equals the Regulation's.

## 3. How Showdown lands a Regulation

M-D, Champions-related commits on `master` (build = `build (22.x)` check run):

| Time | Commit | What | Build |
|---|---|---|---|
| 12-02 07:59 | `273d6e76` | v1.3.0 data: `formats-data`, items, learnsets, moves, `config/formats.ts` (+1,769 −341) | green |
| 08:04 | `d5a4a8f1` | December balance changes, champions and championsregmb (#12475) | red |
| 08:06 | `e36af11a` | Fix build | (no run) |
| 08:47 | `a3f2e8ad` | Ability changes (base `data/abilities.ts`, `data/text/*`) | red |
| 08:53 | `0be6e147` | Reg M-C item bans | — |
| 09:27 | `0f3a6311` | Greninja-Bond can Mega Evolve | — |
| 10:18 | `fa76963d` | Commanding Tatsugiri redirect | green |
| 19:05 | `412331b9` | Flash Fire boost permanent | green |
| 19:16 | `362d3972` | Normalize forms' learnsets | green |
| 12-03 04:10 | `0e0041bb` | Rock Slide description 20% | red |
| 04:29 | `904f7284` | Fix lint | green |
| 05:00 | `239efba0` | Order Up after Tatsugiri faints | green |
| 06:33 | `dd7a835c` | Preserve Regulation M-B (`championsregmb` made self-standing, +196 −1,020) | green |

- **Count and span.** M-D: about 13 commits over about 22.5 hours. M-C: 1 big commit plus about 4 fixes over 2 days. M-B: 3 commits on day 0, fixes to day 4. M-A: about 20 commits over 10 days.
- **No completeness signal.** Showdown has no tags after `v0.11.11` (2026-07-28) and no release notes. `publish.yml` publishes to npm only when `package.json`'s version changes. CI runs on every push but `master` goes red and green between commits, so "green" means "builds", not "data complete". Mod layout shifts mid-landing: M-D landed in `champions` with M-C's formats still on it (DEV-464), and M-B's mod was rewritten the next day.
- **Early signal.** Balance numbers can sit in an open Showdown PR for two weeks before go-live (#12475). New-Regulation data does not: `273d6e76` was pushed straight to `master` after the update, from a contributor's data.

## 4. Per source, the detail

### Showdown (`smogon/pokemon-showdown`)

- What it covers and how accurate: DEV-262 (one source covers everything, with PP, height and stale-text corrections).
- Shape: TypeScript data files, unpublished as a package between rare npm releases. The layout per Regulation is not stable: `championsregma` existed 06-17 to 09-09, `championsregmb` from 09-09, and from 12-02 `champions` holds M-D while M-C formats also point at it.
- Licence: MIT.

### `@pkmn/dex` and `@pkmn/mods`

- DEV-364: hand-published after an import; 10 h to 49 days. On 2026-12-03 `latest` is still 0.11.0 (published 2026-11-09); `pkmn/ps` had commits on 11-26 and 11-30, none an import.
- Typed, MIT, semver-pinned (ADR 12).

### PokeAPI

- Has a `champions` version group (id 32, generation IX) and a `champions` Pokédex of 254 species, kept current with the roster within about a day.
- Missing: Champions move changes (`/move/rock-slide` accuracy 90, effect chance 30, no Champions past value), learnsets for every species added from M-C on, and (DEV-262) Champions move and item text.
- Contributors sometimes land data from announcements before go-live (PR #1664, 09-02).
- Deploys: `PokeAPI/api-data` is regenerated by an updater bot after merges; the live API caches for a day (`cache-control: max-age=86400`).
- BSD-3-Clause code and data, plus a fair-use policy for the hosted API. Fine for sprites (ADRs 29, 32), not enough for game data.

### Serebii

- Fastest human-readable source: lists within minutes of go-live, edit times posted. Matches Showdown (DEV-262).
- HTML only, © Serebii.net, no reuse licence. Not shippable or fetchable by MyVGC.

### Bulbapedia

- Regulation pages are drafted before go-live from announcements and filled about 1.5 h after; move pages trail by days. The MediaWiki API gives wikitext, not structured data.
- CC BY-NC-SA 2.5: NonCommercial and ShareAlike clash with an MIT app on paid hosting.

### Pikalytics

- A usage-statistics site: "Stats from ladder/online play on Pokemon Showdown" and tournaments on Limitless. Its M-D data exists because Showdown's M-D ladder exists. Base stats are shown but no game data source is named.
- No API, no terms (only a privacy policy).

### Champions Lab

- Says it does its own "data curation" and runs a battle simulation engine; names no data source, no repo. Its M-D roster on 12-02 fits the 11-25 announcement plus Serebii or Showdown.
- Terms forbid "automated means to scrape, copy, or redistribute the Service's data at scale without permission" and limit use to "personal, non-commercial use".

### Official sources

- Balance patches: a Pokémon HOME news page with before → after values for changed entries only, about two weeks ahead (2026-11-18 for 12-02). "Applied to battles in all regulations."
- Regulations: dates and headline additions about a week ahead (M-D on 11-25; M-C's Mega Z abilities on about 09-01, which PokeAPI used). The full list and new movepools come with the game update.
- No API, no data files. TPC copyright.

### Datamines and community datasets

- No public Champions datamine was found. Showdown's v1.3.0 data came from a contributor (`@lusamine`), credited in the commit, source not stated; PR #12114 for 1.1.0 was "still waiting on personal data and learnsets".
- `otterlyclueless/pokemon-champions-data`: JSON for 258 entries, built from Showdown and checked against Serebii, licence unclear (`NOASSERTION`), last pushed 2026-04-16 (M-A only).

## What this means for the map

- **Showdown's `master` is the earliest reusable source**: about 6 hours after go-live for the last two Regulations and the Balance patch, versus days to weeks for `@pkmn`. The day-1 floor in DEV-465 ("24 hours after Showdown's data is complete") is reachable only by reading Showdown directly, not through npm.
- **"Complete" has to be judged by MyVGC**, since Showdown gives no signal: for example, wait for a quiet period after the burst, require a green build, or check markers per Regulation (DEV-464's `BROUGHT_IN` test).
- **Balance patch numbers can be known two weeks early** from the official page and Showdown's open PR. That makes "data ahead of the start date" (the map's Not yet specified) feasible for Balance patches through Balance corrections (ADR 36), but not for a new Regulation's species data.
- **No other source can replace Showdown**: PokeAPI lacks Champions move changes and recent learnsets; Serebii and Bulbapedia can't be reused; Pikalytics and Champions Lab are downstream of Showdown and announcements.
