# Patch day

From 2026-11-30 (DEV-375, ADR 33): what to do when Pokémon Champions ships a Balance patch before @pkmn publishes it. Decided in DEV-369.

## Patch day

1. **Ask @pkmn for a release.** Open an issue on [pkmn/ps](https://github.com/pkmn/ps/issues) asking for a release with the Champions patch, or ask on @pkmn's Discord (linked from the [pkmn/ps README](https://github.com/pkmn/ps)). The FAQ invites requests for a one-off release (DEV-364).
2. **Decide whether to correct.** Always correct base stats: the image reader checks screenshot stat values against them. Correct a move's power, accuracy, PP, priority or secondary-effect chance when the wait would cause faults; cosmetic changes can wait for @pkmn.
3. **Write a Balance correction** in `packages/core/src/balance-corrections.ts`, one entry per number, with Showdown IDs and Showdown's numbers:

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

   `from` is what @pkmn has now; `to` is the patched number. `pp` is the stored PP, not the PP Champions shows. The one-percentage rule rewrites a single "N% chance" and stated accuracy by itself.
4. **Ship it.** `pnpm test` runs the expiry test, which passes while @pkmn still has `from`. A merged change to the file releases like a data bump.
5. **When @pkmn's bump arrives**, the expiry test fails it on purpose: "@pkmn has this now: remove the correction" (remove the entry in the bump's PR), or "@pkmn disagrees with this correction: decide which is right".
