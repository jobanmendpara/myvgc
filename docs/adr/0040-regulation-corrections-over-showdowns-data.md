# 40. Regulation corrections over Showdown's data

Date: 2026-12-03
Status: Accepted (DEV-474). Builds on ADR 18 and ADR 36. Amended by ADR 41: a correction bridges the wait for the Data bump that brings Showdown's change, and the expiry test reads the data extracted from Showdown instead of @pkmn.

## Context
MyVGC judges a Team against its Regulation with Showdown's data, through exact pins of `@pkmn/dex` and `@pkmn/mods` (ADRs 12 and 18). An older Regulation has its own mod, such as `championsregmb` for M-B, which inherits the latest mod and marks what the older Regulation lacks as non-standard (`isNonstandard`). Its learnsets inherit the latest ones too, so a move a species learns only in a later Regulation is in its M-B learnset, and only that mark keeps it out.

On 2026-12-03 Showdown corrected M-B (smogon/pokemon-showdown#12525): 13 moves and the ability Aura Guard, all of which arrived with Version 1.2.0 on M-C's first day, are now non-standard in M-B. @pkmn 0.11.0 predates that, so an M-B Team using Slash was judged legal although Showdown rejects it. Waiting for @pkmn can take weeks (DEV-364), and pkmn/ps's import only copies mod files it already knows, so it may skip the new `championsregmb/abilities.ts` altogether.

ADR 36's Balance corrections only set numbers; they leave "what is in a Regulation" to @pkmn. Legality also didn't read the non-standard mark on moves and abilities, only on species and items.

## Decision
- **Legality reads the mark on moves and abilities.** A move in the species' learnset, or an ability the species has, that the Regulation's data marks non-standard is a problem: "Slash isn't allowed in Reg M-B." A move the species can't learn is still "can't learn", and judged first.
- **A Regulation correction** takes one move or ability out of one mod, by Showdown ID, until @pkmn's data does. The table is `REGULATION_CORRECTIONS` in `packages/core/src/regulation-corrections.ts`. Legality treats an entry exactly as if the mod marked it non-standard. Nothing else reads it: the names list and the Pokédex cover every Regulation, so they don't change.
- **Only removals, and only when Showdown has made them.** A correction copies a change already on Showdown's `master`, checked against the game (Serebii or Bulbapedia). Adding something to a Regulation, or species, items and learnsets, waits for @pkmn.
- **Expiry**, as for Balance corrections: a test checks each entry against @pkmn's data. It passes while @pkmn still allows the entry in that mod, fails with "@pkmn has this now: remove the correction" once @pkmn marks it, and fails when @pkmn's data has no such move or ability or two corrections name the same one. So the data bump that brings Showdown's change fails until the correction is removed in it.

## Consequences
- An M-B Team is judged as Showdown judges it, ahead of @pkmn, at the cost of a hand-written list.
- Once @pkmn has Showdown's M-B data, the rule on the mark keeps Slash out with no correction left; without that rule, removing the correction would let it back in.
- A correction changes only legality, which is worked out on each request (ADR 18), so it needs no data version change. Unlike a Balance correction it doesn't release itself (ADR 34); it ships with the next release.
- M-C's data marks no move in any learnset, and no ability of a Pokémon in Champions, as non-standard, so its legality is unchanged.
