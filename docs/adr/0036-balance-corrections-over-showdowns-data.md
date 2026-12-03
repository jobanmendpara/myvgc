# 36. Balance corrections over Showdown's data

Date: 2026-11-30
Status: Accepted (DEV-369, DEV-375). Builds on ADR 12. Amended by ADR 41: a correction bridges the wait for the Data bump that brings the patch, and **from** and the expiry test read the data extracted from Showdown instead of @pkmn. ADR 41 also revisits this ADR's ruling against reading Showdown directly: it reads Showdown's own `Dex`, not copies of its mod files.

## Context
MyVGC reads Pokémon Champions' numbers from Showdown's data, through exact pins of `@pkmn/dex` and `@pkmn/mods` (ADR 12), and Renovate bumps the pins. A Balance patch can't reach MyVGC until @pkmn publishes it. DEV-364 found that @pkmn publishes by hand: once an import is done, npm has it within 6 hours to 2.4 days, but a change waits for the next import. That wait was about 10 hours for one change, 49 days for Regulation M-C, and once four months. npm has no nightly or prerelease tag.

Some numbers can't wait. The image reader checks the stat values on a screenshot against the species' base stats and works the Stat Points out from them, so a patched base stat makes it flag correct readings and work out wrong Stat Points, and the stat calculator shows wrong values. A move's power, accuracy, PP, priority or secondary-effect chance is shown in the pickers and the Pokédex. Reading Showdown's Champions mod directly, by vendoring or building it, is fragile by its importer author's account, so it is out (DEV-369).

## Decision
- **Ask @pkmn first.** On patch day the maintainer asks @pkmn for a release, by GitHub issue or on Discord. They add a Balance correction when the wait would cause faults, and use their judgment otherwise. Base-stat changes are always corrected. Cosmetic number changes can wait.
- **A Balance correction** sets one number over Showdown's data. The table is `packages/core/src/balance-corrections.ts`, `BALANCE_CORRECTIONS`, which ships empty. Each entry names a species or a move by Showdown ID, one field, and two values: **from**, what @pkmn has now, and **to**, the patched number.
- **Fields.** A species' base stats (`hp`, `atk`, `def`, `spa`, `spd`, `spe`), and a move's `power`, `accuracy`, `pp` (the stored PP; the Pokédex works out Champions' PP from it), `priority` and `chance` (a secondary effect's chance; a move with more than one names which). Nothing else: types, learnsets, and ability or item behaviour wait for @pkmn. Text-only behaviour changes use the existing `MOVE_CORRECTIONS` and `ABILITY_CORRECTIONS`. A move that never misses can't be corrected to or from a percentage.
- **Applied where the data is read.** Base stats in the names list, so the stat calculator and the image reader's stat checks use them. Move power and accuracy in the names list, and accuracy, PP, priority and chances in the Pokédex. The corrections are applied to the numbers before the one-percentage rule (DEV-374), so a move's text follows a new chance or accuracy by itself.
- **Text the rule can't fix** (two chances, an effect with no number) goes on the same entry as replacement sentences for `shortDesc` and `desc`, in the `replacing` style: building the Pokédex throws if @pkmn's text no longer says the stale sentence.
- **Expiry.** A test checks each entry against @pkmn's data:
  - @pkmn has **from**: the correction applies, and the test passes.
  - @pkmn has **to**: the test fails with "@pkmn has this now: remove the correction".
  - anything else: it fails with "@pkmn disagrees with this correction: decide which is right".
- **A bump PR stops on purpose.** The Renovate bump that brings the patch fails that test, so it can't auto-merge until the maintainer removes the correction in that PR, or decides which number is right.

## Consequences
- MyVGC can show a Balance patch's numbers on patch day, at the cost of numbers written by hand. A wrong `to` stays wrong until @pkmn's bump disagrees with it.
- Showdown's own data, read anywhere other than the names list and the Pokédex (battle logic MyVGC doesn't use), doesn't carry the corrections.
- Every correction ends in a failing bump: removing it is part of the bump's work, not a later clean-up.
- A merged change to the Balance corrections is to release like a data bump, through the auto-release planned in map DEV-363.
- The data version (`DATA_VERSION`, DEV-376) ends in a short hash of the table, so devices fetch the names list and the Pokédex again once a correction ships.
- Two corrections to the same number, or one naming a species or move @pkmn's data doesn't have, fail the same test.
