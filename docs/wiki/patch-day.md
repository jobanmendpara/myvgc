# Patch day

From 2026-11-30: what to do when Pokémon Champions ships a Balance patch before MyVGC's data has it. Decided in DEV-369; ADR 36 is the source of truth, and DEV-375 built the Balance corrections (PR #613, `jobanmendpara/myvgc@9fcb6a8`). Rewritten on 2026-12-03 for DEV-480: the data is now extracted from Showdown (ADR 41, `docs/adr/0041-game-data-is-extracted-from-showdown-at-a-settled-commit.md`), so there is no third party to ask for a release. (Superseded: until then step 1 asked @pkmn for one.) [Data bump](#data-bump) rewritten on 2026-12-04 for DEV-481, which made the bump a scheduled workflow.

## Patch day

1. **Look for it on Showdown.** If Showdown's `master` has the patch, make a [data bump](#data-bump) instead of correcting by hand. (Added 2026-12-04, DEV-481, `jobanmendpara/myvgc@32a36ae`: the scheduled workflow opens it by itself once the patch has settled, so there is nothing to do but check for its PR.)
2. **Otherwise decide whether to correct**, by ADR 36's rule: base stats always, other numbers when the wait would cause faults.
3. **Write a Balance correction** in `packages/core/src/balance-corrections.ts`, one entry per number, with Showdown IDs and Showdown's numbers (`pp` is the stored PP, which Champions caps at 20):

   ```ts
   export const BALANCE_CORRECTIONS: readonly BalanceCorrection[] = [
     { species: 'incineroar', field: 'spe', from: 60, to: 65 },
     { move: 'rockslide', field: 'chance', from: 30, to: 20 },
     // A move with two chances names which (from 0), and swaps the text the rule can't fix.
     {
       move: 'firefang',
       field: 'chance',
       secondary: 1,
       from: 10,
       to: 20,
       shortDesc: ['10% chance to flinch', '20% chance to flinch'],
     },
   ]
   ```

4. **Run `pnpm test`.** The expiry test in `packages/core/test/balance-corrections.test.ts` passes while the extracted data still has `from`.
5. **When the data bump that brings the patch arrives**, that test fails it on purpose (ADR 36, "Expiry"). Remove the entry in the bump's PR, or decide which number is right.

## Data bump

From 2026-12-04 ([DEV-481](https://linear.app/mendpara/issue/DEV-481), `jobanmendpara/myvgc@ae3bdae`) the "Data bump" workflow (`.github/workflows/data-bump.yml`) makes the bump:

- It runs hourly, and by hand from the Actions tab. `packages/core/scripts/settled-commit.ts` picks the commit by ADR 41's settle rule, and does nothing when none is newer than the pinned one.
- It extracts that commit's data. Only a change to a mod's data or to the list of Champions mods counts: a commit that leaves them alone moves no pin and releases nothing.
- It opens one PR on the branch `data-bump/showdown`, through MyVGC's own GitHub App, with the Showdown compare link and the species, moves, items and abilities that changed. Auto-merge is queued on it. A later run adds a commit to that branch when Showdown's data has moved on. It closes the PR when the data is the same as on `main` again, and replaces it when the data on `main` has changed under it.
- Merging it changes `data/showdown/commits.json`, which "Auto-release" releases as the next patch version.
- Without the repository secrets `DATA_BUMP_APP_CLIENT_ID` and `DATA_BUMP_APP_PRIVATE_KEY`, it skips with a notice.

(Superseded 2026-12-04: from 2026-12-03 (DEV-480, `jobanmendpara/myvgc@c143cee`) until DEV-481 a bump was by hand, and was released by pushing a tag, since the auto-release workflow still watched the old @pkmn versions.)

From 2026-12-04 ([DEV-478](https://linear.app/mendpara/issue/DEV-478), `jobanmendpara/myvgc@eb65c51`), tests pick their examples from the extracted data, or from something Champions never has (Syclant, a Master Ball), and the names list's and Pokédex's size budgets are gzipped bytes per entry. Write new ones the same way. With both mods extracted at Showdown `992df22b` (M-D's data, in a scratch copy), the only core tests that failed were ones M-D itself causes: the calendar's M-D mapping guard, the Regulation corrections' expiry test, Special Order's missing ability ([DEV-430](https://linear.app/mendpara/issue/DEV-430)), and the Sprite and Item icon coverage rows ([DEV-482](https://linear.app/mendpara/issue/DEV-482)). With `champions` still frozen, only the expiry test failed. API tests passed both ways. (Superseded for the coverage rows later on 2026-12-04, by DEV-482 below.)

From 2026-12-04 ([DEV-482](https://linear.app/mendpara/issue/DEV-482), `jobanmendpara/myvgc@d4ca8b4`, ADR 42), those coverage rows are no longer tests, so a bump that adds a species or held item with no Sprite or Item icon, or removes one that has a row, passes them. `.github/workflows/picture-gaps.yml` runs `pnpm --filter @myvgc/core pictures:gaps` daily and reports the gaps as a Linear Chore, "Missing or leftover Sprites and Item icons", commenting on the open one only when the list changes. To fill a gap, add or remove the row and run `pnpm sprites:update`; the files still have to match the rows, which stays a required test. (Superseded 2026-12-10, DEV-332, ADR 33: the report is a GitHub Issue of Type Task labelled Chore (#806 was its cutover test), not a Linear Chore; see [Move to GitHub Issues](move-to-github-issues.md).)

From 2026-12-04 ([DEV-483](https://linear.app/mendpara/issue/DEV-483), ADR 42), `.github/workflows/image-bump.yml` fills those gaps itself, every six hours. `pnpm --filter @myvgc/core pictures:bump --out <folder>` derives a row for each gap (a base species by its National Dex number; a form by the ID PokeAPI's API gives its lower-cased name; an item by its slug), checks that the file exists at PokeAPI/sprites' newest commit, adds the rows to `sprites.ts` and `icons.ts` and moves the pin there. The workflow then runs `pnpm sprites:update` and opens the one PR `image-bump/pokeapi` through the Data bump's GitHub App, with auto-merge queued; a merge that changes `apps/web/public/sprites/` or `item-icons/` releases the next patch version. A gap it can't fill (PokeAPI doesn't have the file yet, or doesn't know the form by its Showdown name, as with `greninjabond`, which PokeAPI calls `greninja-battle-bond`) stays in the daily report and is named in the PR's body when other rows are added. Add that row by hand in `BY_HAND` and run `pnpm sprites:update`. While its PR is open there is no second one. Moving the pin can change art that was already there; the PR body says how many files. To stop it, disable the workflow; closing its PR only gets it opened again.

### When the PR's checks fail

1. **Push the fix to `data-bump/showdown`**, such as removing a Balance correction or Regulation correction its expiry test names. Auto-merge is still queued, so it merges once the checks pass.
2. Once a person's commit is on the branch, "Update branch" included, the workflow leaves the PR alone until it merges or closes. The next bump brings anything newer.
3. To start over, close the PR: the next run deletes the branch and opens a new one.
4. A new item fails the item categories test, which names it: add its row to `packages/core/src/item-categories.ts` (ADR 52). Mega Stones and Berries need none.
5. A fix that belongs on `main` instead, such as to the extractor, goes in its own PR. Once it merges, close the bump PR so the next run opens one from the new `main`.

To hold bumps back, disable the workflow in the Actions tab. Closing the PR only gets it opened again. Converting the PR to a draft keeps the workflow from queuing auto-merge on it, but not from updating it.

On 2026-12-04 a trial extraction at Showdown `992df22b` (`jobanmendpara/myvgc@32a36ae`, undone afterwards) failed only the Regulation corrections' expiry test among core's tests, and with the Regulation corrections removed every package's tests passed. That commit has Showdown's M-B changes (`dd7a835c`), so the first scheduled bump needs the `championsregmb` corrections removed in its PR.

### When the workflow fails

A failed run opens a Linear Bug, "Data bump workflow failed", or comments on the open one. It runs hourly, so a lasting fault, such as Showdown changing its `Dex` API (ADR 41 expects about 4 a year), adds a comment each hour until it is fixed or the workflow is disabled. (Superseded 2026-12-10, ADR 33 and, for the label, ADR 46: it opens a GitHub Issue of Type Bug, with no kind label, or comments on the open one, as #804 did for "Image bump workflow failed"; see [Move to GitHub Issues](move-to-github-issues.md).) (Superseded 2026-12-16, ADR 48: it files an Orbit task labelled Bug, or comments on the open one; added 2026-12-18, MYVGC-873.)

### By hand

`GH_TOKEN=$(gh auth token) pnpm --filter @myvgc/core showdown:settled` prints the commit a bump would take, or nothing. `pnpm --filter @myvgc/core showdown:extract <full commit hash>` extracts any commit.

(Superseded for the freeze 2026-12-04, [DEV-430](https://linear.app/mendpara/issue/DEV-430): `champions` follows the pin and holds M-D; M-C is the frozen copy `championsregmc`. See [adding a Regulation](adding-a-regulation.md#the-m-d-change).)

## When Showdown takes something out of an older Regulation

From 2026-12-03 (DEV-474, ADR 40). When Showdown's `master` marks a move or ability non-standard in an older Regulation's mod (such as `championsregmb`) and no data bump has brought it yet:

1. **Check it against the game** on Serebii or Bulbapedia. If Showdown is wrong, report it rather than copying it.
2. **Write a Regulation correction** in `packages/core/src/regulation-corrections.ts`: the mod, `move` or `ability`, and the Showdown ID.
3. **Run `pnpm test`.** The expiry test in `packages/core/test/regulation-corrections.test.ts` passes while the extracted data still allows the entry, and fails the data bump that brings Showdown's change, so the entry is removed in that PR.

Related: [adding a Regulation](adding-a-regulation.md), [shipping flow](shipping-flow.md), [Move to GitHub Issues](move-to-github-issues.md), [preview](preview.md), [2026-12-12 chief-of-staff round](chief-round-2026-12-12.md).
