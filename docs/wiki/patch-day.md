# Patch day

From 2026-11-30: what to do when Pokémon Champions ships a Balance patch before MyVGC's data has it. Decided in DEV-369; ADR 36 is the source of truth, and DEV-375 built the Balance corrections. Rewritten on 2026-12-03 for DEV-480: the data is now extracted from Showdown (ADR 41, `docs/adr/0041-game-data-is-extracted-from-showdown-at-a-settled-commit.md`), so there is no third party to ask for a release. (Superseded: until then step 1 asked @pkmn for one.)

## Patch day

1. **Look for it on Showdown.** If Showdown's `master` has the patch, make a [data bump](#data-bump) instead of correcting by hand.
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

As of 2026-12-03 (DEV-480, `jobanmendpara/myvgc@c143cee`) a bump is by hand, until "Scheduled Showdown data bump" ([DEV-481](https://linear.app/mendpara/issue/DEV-481)) lands:

1. Pick a settled Showdown commit by ADR 41's rule.
2. Run `pnpm --filter @myvgc/core showdown:extract <full commit hash>`, then `pnpm test`.
3. Open a PR with the changed JSON in `packages/core/data/showdown/`. The auto-release workflow still watches the old @pkmn versions until DEV-481, so release it by pushing a tag.

From 2026-12-04 ([DEV-478](https://linear.app/mendpara/issue/DEV-478), `jobanmendpara/myvgc@eb65c51`), tests pick their examples from the extracted data, or from something Champions never has (Syclant, a Master Ball), and the names list's and Pokédex's size budgets are gzipped bytes per entry. Write new ones the same way. With both mods extracted at Showdown `992df22b` (M-D's data, in a scratch copy), the only core tests that failed were ones M-D itself causes: the calendar's M-D mapping guard, the Regulation corrections' expiry test, Special Order's missing ability ([DEV-430](https://linear.app/mendpara/issue/DEV-430)), and the Sprite and Item icon coverage rows ([DEV-482](https://linear.app/mendpara/issue/DEV-482)). With `champions` still frozen, only the expiry test failed. API tests passed both ways. (Superseded for the coverage rows later on 2026-12-04, by DEV-482 below.)

From 2026-12-04 ([DEV-482](https://linear.app/mendpara/issue/DEV-482), `jobanmendpara/myvgc@d4ca8b4`, ADR 42), those coverage rows are no longer tests, so a bump that adds a species or held item with no Sprite or Item icon, or removes one that has a row, passes them. `.github/workflows/picture-gaps.yml` runs `pnpm --filter @myvgc/core pictures:gaps` daily and reports the gaps as a Linear Chore, "Missing or leftover Sprites and Item icons", commenting on the open one only when the list changes. To fill a gap, add or remove the row and run `pnpm sprites:update`; the files still have to match the rows, which stays a required test.

## When Showdown takes something out of an older Regulation

From 2026-12-03 (DEV-474, ADR 40). When Showdown's `master` marks a move or ability non-standard in an older Regulation's mod (such as `championsregmb`) and no data bump has brought it yet:

1. **Check it against the game** on Serebii or Bulbapedia. If Showdown is wrong, report it rather than copying it.
2. **Write a Regulation correction** in `packages/core/src/regulation-corrections.ts`: the mod, `move` or `ability`, and the Showdown ID.
3. **Run `pnpm test`.** The expiry test in `packages/core/test/regulation-corrections.test.ts` passes while the extracted data still allows the entry, and fails the data bump that brings Showdown's change, so the entry is removed in that PR.
