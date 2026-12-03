# How MyVGC sources Pokémon Champions game data

Written 2026-12-03 for [DEV-471](https://linear.app/mendpara/issue/DEV-471), part of the map [DEV-465](https://linear.app/mendpara/issue/DEV-465) ("How MyVGC sources Champions game data"). It answers the map's seven questions in order, then gives a recommendation, the decisions the maintainer has to make, and the follow-up issues each outcome would create.

Nothing here is decided yet. The decisions are made with the maintainer in "Build Pokémon data from Showdown's repo instead of waiting on @pkmn?" ([DEV-463](https://linear.app/mendpara/issue/DEV-463)) and "Do we build an Admin setting for the game data source, and what does it control?" ([DEV-472](https://linear.app/mendpara/issue/DEV-472)).

## Sources

This report draws on six research notes. Each lives on a research branch that is never merged, and each holds the detail, the commands and the primary sources behind its claims:

| Research | Question | Branch |
|---|---|---|
| [DEV-466](https://linear.app/mendpara/issue/DEV-466) | What game data does MyVGC use, where does each piece come from, and which features use it? | [`research/game-data-inventory`](https://github.com/jobanmendpara/myvgc/blob/research/game-data-inventory/docs/research/dev-466-game-data-inventory.md) |
| [DEV-467](https://linear.app/mendpara/issue/DEV-467) | Which outside sources carry Champions game data, how soon after release, and on what terms? | [`research/champions-data-sources`](https://github.com/jobanmendpara/myvgc/blob/research/champions-data-sources/docs/research/dev-467-champions-data-sources.md) |
| [DEV-468](https://linear.app/mendpara/issue/DEV-468) | What would it cost to build our game data from Showdown, directly or through pkmn/ps's tooling? | [`research/build-from-showdown`](https://github.com/jobanmendpara/myvgc/blob/research/build-from-showdown/docs/research/dev-468-build-from-showdown.md) |
| [DEV-469](https://linear.app/mendpara/issue/DEV-469) | Can a newer source be layered over @pkmn without hand work, M-D's base-data changes included? | [`research/layering-sources`](https://github.com/jobanmendpara/myvgc/blob/research/layering-sources/docs/research/dev-469-layering-sources.md) |
| [DEV-470](https://linear.app/mendpara/issue/DEV-470) | Could one game data source, chosen on the Admin page, serve every feature? | [`research/single-source-admin-setting`](https://github.com/jobanmendpara/myvgc/blob/research/single-source-admin-setting/docs/research/dev-470-single-source-admin-setting.md) |
| [DEV-473](https://linear.app/mendpara/issue/DEV-473) | How can new species and held items have Sprites and Item icons on day 1 when PokeAPI lags? | [`research/day-one-images`](https://github.com/jobanmendpara/myvgc/blob/research/day-one-images/docs/research/dev-473-day-one-images.md) |

Rechecked on 2026-12-03 at about 13:00 UTC: `@pkmn/mods` on npm is still `0.11.0` (2026-11-09), Showdown has had no commit under `data/mods` since `dd7a835c` (06:33 UTC), and PokeAPI's M-D Sprite PR ([PokeAPI/sprites#307](https://github.com/PokeAPI/sprites/pull/307)) is still open.

Times are UTC. A Regulation goes live at 02:00 UTC on its start day. "Day 1" means what the map's Notes settled: Users have the data within about 24 hours of the Regulation or Balance patch going live, and never later than 24 hours after Showdown's data is complete.

## Summary

- **Two upstreams feed everything.** Showdown's data through `@pkmn/dex` and `@pkmn/mods` (exact npm pins) supplies all game data. PokeAPI's sprites repo (a pinned commit, committed as WebP) supplies Sprites, Item icons and Type icons. Everything else is hard-coded in `packages/core` or committed. Nothing is fetched at runtime.
- **@pkmn is the bottleneck.** Showdown had each of the last two Regulations and the December 2026 Balance patch about 6 hours after go-live. @pkmn's maintainer publishes by hand, 1 to 49 days later, and M-D is still not on npm 35 hours after go-live. No route through @pkmn's npm releases can promise day 1.
- **PokeAPI is a second gate, for Sprites only.** Any Data bump that adds species or held items fails `sprites.test.ts` and `icons.test.ts` until a person adds rows and the files exist upstream. M-D's Item icons were already at our pinned commit; its Sprites are not on PokeAPI yet. `smogon/sprites` had the same art 1.5 hours after go-live.
- **No other source can replace Showdown.** PokeAPI lacks Champions move changes and recent learnsets. Serebii and Bulbapedia can't be reused. Pikalytics and Champions Lab sit downstream of Showdown. Only the official announcement is earlier, and only for Balance patch numbers (14 days) and roster headlines (7 days).
- **Recommendation: change the route.** Build our game data from Showdown's own `Dex` at a pinned, settled commit, committed as JSON in `packages/core`, and drop @pkmn. Decouple Sprites and Item icons from Data bumps, and fill them with an automated image bump. Build no Admin source picker; at most, a read-only Admin panel showing the install's Data version. This needs two new ADRs.

---

## 1. Every data dependency (map question 1)

From DEV-466, which has the full inventory and a feature-by-piece table.

| Piece | Comes from | How it reaches the app | Updated by |
|---|---|---|---|
| Species and forms, moves, items, abilities, learnsets, base stats, types, descriptions, legality data per mod, display names | Showdown, through `@pkmn/dex` 0.11.0 and `@pkmn/mods` 0.11.0 | npm, loaded only in the API (about 900 KB gzipped). The web app gets `/api/names` (about 31 KB gzipped) and `/api/pokedex` (about 78 KB gzipped), kept on the device by Data version | Renovate's Data bump, auto-merged and auto-released (ADR 34). Upstream, the @pkmn maintainer imports and publishes by hand |
| Sprites (383), Item icons (167), Type icons (18) | PokeAPI `sprites` at commit `c0542f7` | `pnpm sprites:update` writes WebP into `apps/web/public`; the service worker precaches them | A person only |
| Stat Alignments, the 18 types, the type chart, Champions' PP formula, banned tags and clauses, `REGULATION_MODS`, text corrections, Balance corrections (empty today) | Hard-coded in `packages/core`, most of it tested against @pkmn | Bundled | A person |
| Regulation and Season dates | The install's database (ADR 39) | `/api/calendar` | The install's Admin |
| Official Team List PDF | Committed, SHA-checked | Read from disk by the API | A person, each Regulation |
| Image reader | Anthropic's API at runtime | Runtime call | A person, under ADR 24's `pnpm accuracy` rule |

Which features use the Showdown data: the pickers, the names list, the Pokédex and its detail cards, paste reading and writing, the save-time name checks (ADR 14), legality warnings (ADR 18), the image reader's name matching and Stat Point maths, Teamsheet reading and export, and the device cache's Data version. `seenTeamSchema` holds free strings, not Champions lists, so a Data bump doesn't trigger ADR 24's `pnpm accuracy` rule.

## 2. Each dependency's strengths and weaknesses (map question 2)

From DEV-466 (inside MyVGC) and DEV-467 (the outside sources).

| Dependency | Freshness | Champions accuracy and completeness | Licence and terms | Shape stability | Work it costs us | If it goes stale or disappears |
|---|---|---|---|---|---|---|
| **Showdown** (`smogon/pokemon-showdown`) | About 6 h after go-live for M-C, M-D and the December Balance patch (about 3 days at launch); fixes trickle for 1 to 4 days | The best available; numbers right, about 12 texts need our corrections (DEV-262). Even Showdown has gaps: at `dd7a835c` the three Tatsugiri Megas' only ability, Special Order, is marked `Future` | MIT | A server, not a library. Its `Dex` API changed in ways an extractor would feel about 4 times in the last year. Mod layout shifts per Regulation: M-C now shares `champions` with M-D | None directly today | Everything downstream stops. No alternative source exists |
| **`@pkmn/dex` + `@pkmn/mods`** | Showdown's lag plus 10 h to 49 days; M-D not yet | Exactly Showdown at the imported commit. 0.11.0's `championsregmb` still allows 13 moves and Aura Guard that Showdown now marks `Future` for M-B | MIT | Typed and stable across versions, but each new Champions mod needs a hand edit in pkmn/ps, and its import silently skips mod files it doesn't know | Near zero per plain bump; a new Regulation is a human PR | Pins keep working from npm; no new data. Missing species are rejected on paste (ADR 14), new Regulations show "Not checked" |
| **PokeAPI `sprites`** | Champions icons: +108 days (M-A), +1 day (M-C), M-D not yet (PR #307 open since +14 h). Item icons were there before M-D allowed the items | Every Champions form so far, in one style | Repo invites downloading; art is TPC's | Numeric file names, so we keep our own 382-row table with 22 hand rows | A person per new species or item; the tests block the Data bump until then | Committed files keep working; a missing one shows a gap (ADRs 29, 32) |
| **PokeAPI as game data** | Pokédex membership within about a day | No Champions move changes, no learnsets from M-C on, no Champions text, no Regulation split, `is_legendary` where Showdown has `Sub-Legendary` | BSD-3-Clause plus a fair-use rule | Stable REST API | n/a (not used) | n/a |
| **Serebii, Bulbapedia** | Lists 14 min to 1.5 h after go-live | Good; matches Showdown | © Serebii.net; CC BY-NC-SA 2.5. Neither can ship in an MIT app on paid hosting | HTML or wikitext | n/a | n/a |
| **Pikalytics, Champions Lab** | Same day | Usage sites, downstream of Showdown and announcements | No terms; ToS forbids scraping | HTML | n/a | n/a |
| **Official announcements** | Balance numbers 14 days ahead, roster headlines 7 days ahead | Partial: changed entries only, prose | TPC copyright | HTML news page | n/a | n/a |
| **Hard-coded core tables, Balance corrections, text corrections** | As fast as a person | Ours; tests compare most against @pkmn | Ours | Ours | Small, but each correction is hand-written and must be removed in the catching-up bump (ADR 36) | n/a |

No public Champions datamine was found. Showdown's v1.3.0 data came from a named contributor.

## 3. Today's process, end to end (map question 3)

From DEV-466, with times measured from git, npm and Actions runs.

1. The game goes live (02:00 UTC for a Regulation).
2. Showdown commits the data in a burst, then fixes it. M-D: 13 commits over about 22.5 hours, two with a red build, and no tag or other completeness signal.
3. **The @pkmn maintainer imports Showdown, fixes the import by hand and publishes to npm.** No workflow does this. *Human, outside MyVGC.*
4. Renovate looks daily between 00:00 and 04:00 UTC and opens a Data bump PR. *Automated.*
5. Required checks run: `check`, `smoke / smoke`, `risky-change-gate`. `packages/core`'s tests stop a bump on purpose for an unknown Champions mod, a mod holding another Regulation's data (DEV-464), stale text, an expired Balance correction, and **any species, form or held item without a Sprite or Item icon row**. *Automated; a failure means a person.*
6. A person maps a new Regulation's mod (`docs/wiki/adding-a-regulation.md`), fixes text, removes expired Balance corrections, and adds Sprite and Item icon rows once PokeAPI has the files.
7. GitHub auto-merges; `auto-release.yml` tags the next patch version and publishes the image (11 minutes for v0.3.1). *Automated.*
8. `deploy.yml` asks Coolify to redeploy. **Today it deploys nothing**: the Coolify variables aren't set ("Set up Coolify hosting and check that a release redeploys it", [DEV-399](https://linear.app/mendpara/issue/DEV-399), is in the backlog).
9. Devices refetch the names list and Pokédex on the next visit, since the Data version changed. Sprites update after the Reload prompt. Self-hosters get the release when they pull `:latest`.

| | Live | Showdown | @pkmn on npm | PokeAPI Champions icons |
|---|---|---|---|---|
| M-A | 2026-04-08 | +3 days | +36 days | +108 days |
| M-B | 2026-06-17 | same day | +1 day | +38 days |
| M-C | 2026-09-09 | +5.5 h | **+49 days** | +1 day |
| M-D and the December Balance patch | 2026-12-02 | +6 h (last fix +28.5 h) | **not yet (+35 h)** | **not yet** |

MyVGC has shipped one Data bump so far (0.11.0, held back on purpose for 22 days, no Champions change). Its own leg, from merge to published image, took 11 minutes. So the time from go-live to Users is almost entirely @pkmn's wait, then a person's PR for a new Regulation, then PokeAPI's wait for Sprites.

## 4. The documents behind today's process (map question 4)

DEV-466 has a one-line summary of each.

- **ADRs:** 12 (Champions only; data from @pkmn, pinned), 14 (Showdown IDs, paste checks), 16 (superseded by 39), 17 (offline device cache keyed by Data version), 18 (legality warnings; the Team List PDF, two files), 24 (reading Teams; `pnpm accuracy`), 29 (Sprites from PokeAPI), 32 (Item and Type icons from PokeAPI), 34 (Data bumps update and release themselves), 36 (Balance corrections), 39 (the calendar lives in the database).
- **Research on `main`:** `pokemon-champions-data.md`, `sprite-sources.md`.
- **Research branches:** `pkmn-publish-lag` (DEV-364), `pokedex-data-sources` and `champions-pokedex-data` (DEV-262), `stale-move-descriptions`, `renovate-smoke-gate`, `item-and-type-icon-sources`, `coolify-redeploy`.
- **Wiki:** `adding-a-regulation.md`, `patch-day.md`, `balance-patches-round-2026-11-30.md`, `icons-rollout.md`, `sprites-rollout.md`.

## 5. Having a new Regulation's or Balance patch's data on day 1 (map question 5)

Showdown's `master` is the earliest reusable source (DEV-467). So day 1 needs MyVGC to read Showdown, not wait for @pkmn. There are four routes. DEV-468 measured routes 2 and 3 by running them against M-D's data; DEV-469 built a proof of route 4.

| | 1. Keep @pkmn (today), with Balance corrections | 2. Extract from Showdown's own `Dex` into committed JSON | 3. Build `@pkmn/dex` and `@pkmn/mods` ourselves from pkmn/ps | 4. Keep @pkmn, layer a generated Showdown overlay while it lags |
|---|---|---|---|---|
| Day 1 | **No.** +10 h to +49 days; a Balance patch's numbers only, through hand-written corrections | Yes, after a settle rule | Yes, after a settle rule | Yes, while the overlay is in place |
| Worked on M-D today? | n/a | Yes. A 45-line script read both Champions mods in 0.26 s; counts match route 3's exactly | Yes, after **3 hand fixes**, one a **silently dropped** mod file | Yes. Reproduces @pkmn 0.11.0 field for field, then adds all of M-D with no hand-written entries |
| Build effort | None | 4–6 days | 2–3 days, plus an npm scope and publishing | Not estimated: a generator that mirrors pkmn/ps's import rules, an expiry check that needs the network, Data version and release changes |
| Failed bumps a year | Few | About 4 (Showdown `Dex` API changes), each failing closed | About 4–8 (each new mod, plus sim refactors) | Not measured; the generator tracks Showdown's file layout and pkmn/ps's rules |
| Silent-failure risk | Low | Low: Showdown's own `Dex` does the layering and text | **High**: seen on M-D | Medium: a file-only overlay was silently wrong in four places; the generated base delta fixes that, but the generator must learn every new kind of file |
| Code we own | Nothing | Extractor (about 200 lines), look-up layer (about 250–400), a workflow | Patches over 1,344 lines of "HERE BE DRAGONS" tooling, a workflow | Generator, expiry script, a second layer in `champions.ts` |
| Change to `packages/core` | None | 5 files ported off `@pkmn/dex` | None (a version rename) | Layers built in `champions.ts`; Data version learns the overlay's pin |
| Sources we depend on | @pkmn | Showdown | Showdown and pkmn/ps | Showdown and @pkmn |
| Image size | — | Smaller (Champions only) | Same | Same |
| ADRs | — | New ADR: changes ADR 12's source, amends 34 and 36 | New ADR | New ADR: ADR 36's context ruled reading Showdown directly out |

### Why route 2

- **Route 4 is not a fallback in practice.** @pkmn lagged every Regulation so far by at least a day, so the overlay would be live through every Regulation's first days and every Balance patch. We'd maintain a generator that copies pkmn/ps's rules *and* live with @pkmn's quirks, two sources and two pins, plus an M-C mod copied from an old @pkmn release.
- **Route 3 keeps the weakest part.** pkmn/ps's import is what makes @pkmn slow: it needs hand edits on most imports and skipped a new mod file without a word. Running it ourselves moves that work onto us.
- **Route 2 has one source and one pin.** Showdown's own `Dex` does the mod layering, text resolution and form learnsets, so we copy none of its rules. When Showdown changes its `Dex` API, the extractor throws or core's tests fail, and nothing ships. Each bump is a readable JSON diff.
- **A safe way in.** The extractor can first run at Showdown `a78551b0`, the commit @pkmn 0.11.0 imported. Porting core onto that output must leave every test passing unchanged, which checks the port before any new data arrives.

Its costs: 4–6 days of work; a scheduled workflow (in `.github/`, a risky path, once) to regenerate the JSON and open the PR with a GitHub App token, since Renovate's hosted app can't run a build and a PR opened with `GITHUB_TOKEN` starts no checks; and Showdown's MIT notice kept next to the generated files.

### Half-landed Regulations: the settle rule

Showdown has no completeness signal, and its in-between data can be wrong, not just incomplete: pinned before `dd7a835c`, M-D's four Mega Stones and ten moves leak into M-B's legality. Any route that reads Showdown needs a rule for which commit to take (DEV-468, DEV-469):

1. Take the newest commit whose own `build` check passed.
2. Require a quiet period after it with no commit to `data/mods/champions*`, `data/{pokedex,moves,items,abilities,learnsets,formats-data}.ts` or `data/text/`.
3. Keep `packages/core`'s tests as the last guard.

Replayed on M-D:

| Quiet period | Bumps it would open (after go-live) | In-between data shipped |
|---|---|---|
| 6 h | `fa76963d` at +14 h, `362d3972` at +23 h, `dd7a835c` at +34.5 h | M-D leaks into M-B's legality until the third bump (warnings on past M-B Teams only) |
| 12 h | `dd7a835c` at +40.5 h | None |

Both stay inside the map's floor (24 hours after Showdown's last fix at +28.5 h, so +52.5 h). Only the 6-hour rule meets "about 24 hours" for the bulk of the data.

### What day 1 still can't remove

- **A new Regulation is still a person's PR.** Its mod mapping, any rule change in `legality.ts` and its tests stay human work (ADR 34, `adding-a-regulation.md`). For M-D, any route also meets Showdown's Special Order inconsistency, which fails "every species has an ability", and test fixtures that assume today's data (Choice Specs not in Champions, Rock Slide's 30% flinch, the Pokédex's 80 KB budget). Route 2 makes that PR possible within hours instead of weeks; it doesn't make it unnecessary.
- **A Balance patch alone** (no new mod) can merge with no person, once its bump passes the checks.
- **The hosted install doesn't redeploy** until Coolify is set up (DEV-399).
- **Data ahead of the start date** (the map's fog) has only one source: the official Balance patch announcement 14 days ahead, also sitting in an open Showdown PR. A new Regulation's species data appears only with the game update. Since Balance corrections apply at once, using them early would show patched numbers before the patch is live.

### Sprites and Item icons on day 1

From DEV-473. The image gate is separate from the data gate and cheaper to remove:

- The UI already copes with a missing image: `Sprite.vue` shows a dashed circle of the Sprite's size and `ItemIcon.vue` an empty gap, in every Sprite style. Only the two coverage tests block a Data bump.
- **Decouple**: move the "a row for every Champions species, form and held item" assertions into a CI job that isn't required, or a scheduled check that opens a Linear issue. Keep "every row has a file and every file a row" as required tests.
- **Automate the image bump**: a scheduled workflow derives the missing rows by rule, checks the files exist upstream, runs `pnpm sprites:update`, and opens a PR that auto-merges; `auto-release.yml` widens to release it.
- **Sprite source**: `smogon/sprites` `src/champions/` had M-D's Sprites at +1.5 h, the same art as PokeAPI's, named from Showdown names (379 of 382 match by rule; the other 3 fall back to the base form). Its terms are no clearer than PokeAPI's, and PokeAPI explicitly invites downloading. Item icons stay with PokeAPI, which had all 12 M-D items at our pin.

## 6. Two sources, one lagging (map question 6)

From DEV-469. Yes, a newer Showdown commit can be layered over @pkmn with no hand-written entries:

- **A file overlay of the Champions folder alone is silently wrong** where a Regulation touches base data: for M-D, Heatran-Mega's and the three Tatsugiri Megas' abilities, Greninjite fitting Greninja-Bond, and Special Order's missing text. No test fails.
- **A generated base-data delta fixes it**: a second `Dex.mod` layer between @pkmn's base data and the Champions mod, written by a script that diffs Showdown's base files against @pkmn. For M-D it is 9 entries.
- **Per-field merging by hand doesn't scale** to a Regulation (learnsets alone are about 1,900 lines). It stays right for Balance corrections. Generated, it is the same as the delta layer.
- **Expiry works per Showdown commit**: npm's `gitHead` for the pinned @pkmn version gives pkmn/ps's commit, its Showdown submodule gives the imported commit, and GitHub's compare API says whether that is at or past the overlay's pin. Per-entry checks can't tell "behind" from "ahead". The check needs the network, so it runs as a script or CI job, not a core test.
- **M-C stays exact only by keeping @pkmn 0.11.0's `champions` as M-C's mod**, and only until the Data bump that brings M-D. After that it needs a frozen copy.

This works, but under route 2 it isn't needed: there is only one source, and "the slower source" is gone. Balance corrections (ADR 36) stay as the per-field layer for the rare case where Showdown itself is slow, with **from** read from the extracted data instead of @pkmn.

The same frozen-copy idea answers the map's fog about a Regulation without a clean mod split. Under route 2 each Regulation's data can come from a mod at a commit: the current Regulation follows the settled pin, a past Regulation with its own Showdown mod (M-B's self-standing `championsregmb`) does too, and a past Regulation Showdown folded into another (M-C) stays frozen at the last commit where its data was right (`a78551b0`, the same data as @pkmn 0.11.0's `champions`).

## 7. An Admin setting that picks the game data source (map question 7)

From DEV-470. **No single source serves every feature**:

- Only Showdown has legality per Regulation, Restricted and Sub-Legendary tags, Showdown IDs and paste names, Champions descriptions and patched numbers.
- Only PokeAPI (of the sources MyVGC may use) has Sprites for every Champions form and Item icons for every held item.

A picker between different sources would break every saved Pokémon build (PokeAPI's slugs fail `showdownId`), every picture's file name, legality, paste reading and the image reader's name matching. Even a picker between two snapshots of Showdown's data has real costs:

- **Device cache**: the web app compares its copies with the Data version it was *built* with, so a runtime change leaves devices stale for up to a day unless the server sends the Data version.
- **Checks**: data chosen at runtime passes none of ADR 34's required checks.
- **Image reader**: `pnpm accuracy` can't run before and after an Admin's click.
- **Self-hosters**: a fetching setting makes offline installs depend on a third party, and changes the "pull `:latest`" promise the map settled.
- **Roles**: ADR 38 limits Admins to the calendar, so any data control widens the role.

The closest things that work, cheapest first:

1. **A read-only Admin "game data" panel**: the running Data version, the Showdown commit (or @pkmn versions), the Balance corrections in force, and whether upstream has newer data. It answers a self-hoster's "is my install current?" and changes nothing.
2. **Balance corrections in the database, editable by an Admin**: a day-1 lever per install, at the cost of a server-sent Data version and installs that disagree.
3. **An Admin action that fetches a newer Showdown snapshot** into the database, Immich-style: same IDs, newer content, but it runs core's checks inside the API, bypasses `pnpm accuracy`, and needs a fallback when a snapshot fails.

Under route 2, options 2 and 3 buy little: the release itself carries Showdown's data within about a day.

---

## 8. Recommendation

**A few targeted changes, not a full redo, and not "nothing changes".**

1. **Game data: route 2.** Extract each Regulation's data from Showdown's own `Dex` at a settled, pinned commit into JSON committed in `packages/core`; drop `@pkmn/dex` and `@pkmn/mods`. A scheduled workflow opens the bump, and the required checks merge it. The Data version becomes the Showdown commit plus the Balance corrections' hash.
2. **Settle rule: newest green build plus a 6-hour quiet period** on the Champions data paths, with core's tests as the last guard.
3. **Regulations without their own mod: frozen at a commit.** M-C's data is taken from `a78551b0` and never regenerated.
4. **Images: decouple and automate.** Coverage of every Champions species and held item moves out of the required checks into a report; a scheduled image bump fills the gaps and releases. Sprites come from `smogon/sprites`; Item icons and Type icons stay with PokeAPI.
5. **Balance corrections stay** (ADR 36), read against the extracted data. Expect to use them rarely.
6. **No Admin source picker.** Optionally a read-only Admin panel showing the install's game data.
7. **Set up Coolify** (DEV-399), or the hosted install never sees any of this on day 1.
8. **Not now: data ahead of the start date.** Only Balance numbers are known early, and showing them before the patch is live would be wrong.

What it would have done for M-D: the first bump PR at about +14 h, carrying all of M-D's species, moves, items, learnsets and the Balance patch. The person's Regulation PR (mapping, Special Order, fixtures) can start the same day instead of waiting for @pkmn, which still hasn't published. Item icons and Sprites follow in the image bump the same day, since PokeAPI already had M-D's Item icons and `smogon/sprites` had its Sprites at +1.5 h.

## 9. Decisions for the maintainer

Each has options and a recommended answer. The first group belongs to DEV-463, the second to DEV-472.

### For "Build Pokémon data from Showdown's repo instead of waiting on @pkmn?" (DEV-463)

| # | Decision | Options | Recommended |
|---|---|---|---|
| 1 | The game data route | (1) keep @pkmn with Balance corrections; (2) extract from Showdown's `Dex` into committed JSON; (3) build @pkmn ourselves from pkmn/ps; (4) keep @pkmn with a generated overlay while it lags | **2** |
| 2 | The settle rule for a Showdown commit | green build plus a quiet period of 0 h, 6 h, 12 h or 24 h | **Green build plus 6 h**; 12 h if in-between data on a past Regulation is not acceptable |
| 3 | A Regulation Showdown gives no mod of its own (M-C) | freeze its data at a commit; rebuild it from the newer mod plus the format's banlist (gets M-C's numbers wrong); judge it with the newer data | **Freeze** at `a78551b0` |
| 4 | Who opens the data bump PR | a GitHub App of our own; a fine-grained PAT | **A GitHub App**: not tied to a person, scoped to this repo |
| 5 | Whether a Data bump may merge with missing Sprites and Item icons | keep the coverage tests required; move them to a report (non-required job or scheduled Linear issue) | **Move them to a scheduled check that opens a Linear issue**, as `report-failure.yml` does; a red non-required check on a merged bot PR is easy to miss |
| 6 | The Sprite source | stay on PokeAPI (gaps for days); `smogon/sprites` `src/champions/` (+1.5 h, rule-derived names, the 3 forms it lacks fall back to their base form) | **`smogon/sprites`**, unless its terms are a concern; the gap is only decoration either way |
| 7 | Data ahead of the start date | build it; leave it | **Leave it**, and move it to the map's Out of scope |
| 8 | ADRs | one ADR for everything; one for game data and one for images | **Two**: "Game data is extracted from Showdown at a settled commit" (changes ADR 12's source, amends ADR 34 and 36) and "Sprites and Item icons follow the data" (amends ADR 29 and 32's Upkeep and Sprite source) |

### For "Do we build an Admin setting for the game data source, and what does it control?" (DEV-472)

| # | Decision | Options | Recommended |
|---|---|---|---|
| 9 | A source picker | build one; don't | **Don't** |
| 10 | A read-only game data panel on the Admin page | build it; don't | **Build it, small**: Data version, Showdown commit, Balance corrections in force, and whether upstream is newer. Viewing changes nothing, so ADR 38 holds |
| 11 | Who sees the panel | Admin; Superadmin only | **Admin**: the role that already looks after the install |
| 12 | Balance corrections editable by an Admin, in the database | yes; no | **No**: route 2 makes them rare, and they'd need a server-sent Data version |
| 13 | An Admin "fetch newer data" action | yes; no | **No**: it bypasses the checks and `pnpm accuracy`, and changes the "pull `:latest`" promise |

## 10. Follow-up issues per outcome

### If the recommendation is taken

In order. Each is meant to be ready for an agent once DEV-463 and DEV-472 lock the decisions above.

1. **ADR: game data is extracted from Showdown at a settled commit** (decision 8), mirrored as "ADR N: …". A risky-path PR.
2. **Extract Showdown's Champions data into committed JSON**: the extractor script, run at `a78551b0` first, with checks that every field it reads exists and every mod it is asked for exists; Showdown's `LICENSE` beside the output. Worth checking first: whether the extracted tables can be fed to `@pkmn/dex`'s `Dex.mod` as plain data (DEV-469 showed it accepts plain data), which would shrink the port. Unverified.
3. **Read game data from the extracted JSON**: port `champions.ts`, `pokedex-data.ts`, `legality.ts`, `teamsheet-writer.ts` and `balance-corrections.ts`; every test passes unchanged against the `a78551b0` output; drop the @pkmn packages; Data version from the Showdown commit; update the glossary's Data bump and Data version.
4. **Regulation data by mod and commit**, including M-C frozen at `a78551b0` (decision 3). May fold into 3.
5. **Scheduled Showdown data bump**: settle rule (decision 2), regenerate, open the PR with the GitHub App (decision 4), auto-merge on the required checks; `auto-release.yml` releases on a pin change; Renovate's @pkmn group removed. A risky-path PR.
6. **ADR: Sprites and Item icons follow the data** (decision 8), mirrored.
7. **Report missing Sprites and Item icons instead of failing the Data bump** (decision 5).
8. **Automated image bump**: missing rows derived by rule, `pnpm sprites:update`, auto-merged PR, release on merge.
9. **Sprites from `smogon/sprites`** (decision 6), with a rule-derived table.
10. **Read-only game data panel on the Admin page** (decision 10).
11. **Test fixtures that don't assume today's data**: Choice Specs, Rock Slide's flinch chance and similar fixtures break on any Data bump for no product reason.

Already filed and still needed: "Set up Coolify hosting and check that a release redeploys it" (DEV-399), and "Check M-D Teams with M-D's rules once @pkmn ships its data" (DEV-430), which under the new route would build on the first Showdown bump instead of @pkmn's. DEV-430 also has to handle Special Order, whichever route brings M-D.

### If @pkmn stays (route 1)

- Issues 6, 7, 8 and 11 above (images and fixtures), and DEV-399.
- Optionally the Admin panel (10), showing @pkmn versions.
- `patch-day.md` keeps "ask @pkmn for a release"; Balance corrections carry Balance patches; new Regulations wait on @pkmn.

### If route 3 (build @pkmn ourselves)

- ADR; a pinned, patched pkmn/ps (the 3 M-D fixes) with a check that fails when Showdown has a `data/mods/champions*` file pkmn/ps lacks; re-versioning such as `0.11.0-showdown.<sha>`; an npm scope and token; a scheduled build-and-publish workflow; Renovate pointed at the new packages.
- Plus issues 6–11.

### If route 4 (overlay over @pkmn)

- ADR (superseding ADR 36's context); the base-delta and mod-file generator; the per-commit expiry script in CI; `champions.ts` building the layers in registry order; Data version and auto-release learning the overlay's pin; a settle rule for the pin; M-C registered from @pkmn 0.11.0's `champions`, then frozen.
- Plus issues 6–11.
