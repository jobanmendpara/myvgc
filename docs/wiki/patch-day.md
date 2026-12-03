# Patch day

From 2026-11-30: what to do when Pokémon Champions ships a Balance patch before @pkmn publishes it. Decided in DEV-369; ADR 36 is the source of truth, and DEV-375 built the Balance corrections.

## Patch day

1. **Ask @pkmn for a release.** Open an issue on [pkmn/ps](https://github.com/pkmn/ps/issues) asking for a release with the Champions patch, or ask on @pkmn's Discord (linked from the [pkmn/ps README](https://github.com/pkmn/ps)). DEV-364 found the FAQ invites requests for a one-off release.
2. **Decide whether to correct**, by ADR 36's rule: base stats always, other numbers when the wait would cause faults.
3. **Write a Balance correction** in `packages/core/src/balance-corrections.ts`, one entry per number, with Showdown IDs and Showdown's numbers (`pp` is the stored PP):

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

4. **Run `pnpm test`.** The expiry test in `packages/core/test/balance-corrections.test.ts` passes while @pkmn still has `from`.
5. **When the data bump that brings the patch arrives**, that test fails it on purpose (ADR 36, "Expiry"). Remove the entry in the bump's PR, or decide which number is right.

## When Showdown takes something out of an older Regulation

From 2026-12-03 (DEV-474, ADR 40). When Showdown's `master` marks a move or ability non-standard in an older Regulation's mod (such as `championsregmb`) and @pkmn hasn't published it yet:

1. **Check it against the game** on Serebii or Bulbapedia. If Showdown is wrong, report it rather than copying it.
2. **Write a Regulation correction** in `packages/core/src/regulation-corrections.ts`: the mod, `move` or `ability`, and the Showdown ID.
3. **Run `pnpm test`.** The expiry test in `packages/core/test/regulation-corrections.test.ts` passes while @pkmn still allows the entry, and fails the data bump that brings Showdown's change, so the entry is removed in that PR.
