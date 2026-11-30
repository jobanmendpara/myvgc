# Stale move descriptions in the Champions data

Checked 2026-11-30 for MyVGC (DEV-367, part of the map DEV-363 "Balance patches reach MyVGC automatically").

The question: which Champions moves' `desc` and `shortDesc` disagree with their data, and how many does the one-percentage rule fix? The rule, as charted: when the text has exactly one "N% chance" and the move has exactly one secondary chance, rewrite N from the data, and do the same for accuracy where the text states it.

## Summary

- **No move disagrees today.** In `@pkmn/dex` and `@pkmn/mods` 0.10.13 and 0.11.0, in both `champions` and `championsregmb`, every percentage a move's text gives for a secondary chance matches the data. No text states a move's accuracy wrongly. So the rule fixes 0 moves today, and `MOVE_CORRECTIONS` needs no new entry for numbers.
- **Showdown already rewrites the text when it changes a chance.** Every Champions override that changes a chance (Dire Claw, Iron Head, Moonblast, Freeze-Dry) or accuracy with a stated effect (Make It Rain) ships its own `desc` and `shortDesc`. The rule is a safety net for a Balance patch where the data lands before the text, or for a temporary correction MyVGC makes itself.
- **The charted rule is too narrow for `shortDesc`.** Fourteen `shortDesc` texts give the chance in shorthand ("30% burn.", "100% -1 Def.", "30% flinch.") with no "chance". With the literal "N% chance", a guard test fails on 8 of them today, and a patch to any of the 14 would leave the `shortDesc` stale. A slightly wider pattern (below) covers them and fails nothing today.
- **No misfires.** Every percentage the rule can touch, on a move with exactly one secondary chance, is that chance. The percentages that mean something else (recoil, healing, Thunder's 50% accuracy in sun, the terrains' note on Secret Power, multi-hit odds, Fickle Beam) sit either outside the pattern or on moves with no secondary chance, so the rule skips them.
- **No overlap with `MOVE_CORRECTIONS`.** Its five entries (Milk Drink, Curse, Disable, Encore, No Retreat) correct behaviour, not numbers. None of them has a secondary chance, so the rule never touches them.
- **Rock Slide at 20% flinch and 95% accuracy works.** Both texts become "20% chance". Its text states no accuracy, and the Pokédex reads accuracy from the data, so 95 shows without a rewrite.
- **If every move with a chance were patched at once**, the proposed rule fixes 108 of 121 and leaves 13 for a human: 4 with two chances, 9 whose effect is certain (100%) and whose text states no number.

## Sources

All facts come from the packages themselves, installed with `npm install --ignore-scripts @pkmn/dex@<v> @pkmn/mods@<v>` into a scratch folder outside the repo, for v = 0.10.13 (the pin) and 0.11.0 (latest on npm).

- The Champions overrides: `@pkmn/mods/build/champions/index.js`, export `Moves` (262 entries in both versions, byte-for-byte the same data).
- `@pkmn/mods/build/championsregmb/index.js`, export `Moves`: two entries, Strength Sap and Wish, both `pp: 10`. No text or chance.
- The merged moves: `Dex.mod('champions', mod).moves.all()` from `@pkmn/dex`, keeping entries with `exists` and no `isNonstandard`, as `packages/core/src/champions.ts` does. 515 moves in each mod.
- `Dex` gives every move a `secondaries` array (Showdown wraps a single `secondary` in it). A chance on the user's own boost, such as Charge Beam's 70%, lives there too, as `secondaries[0].self`. No Champions move has a chance on its top-level `self`.
- The script: [`stale-move-descriptions.cjs`](stale-move-descriptions.cjs). Run it with `node stale-move-descriptions.cjs <folder with node_modules>`. It builds patched mods by spreading extra entries over the mod's `Moves` and calling `Dex.mod` again, which is how an upstream patch would arrive.

## 0.10.13 against 0.11.0

The 515 moves' accuracy, power, PP, secondaries, `self`, `desc` and `shortDesc` are identical in the two versions. The only difference between the two mods is Strength Sap's and Wish's PP (5 in `champions`, 10 in `championsregmb`). So every finding below holds for both versions and both mods.

## How Champions changes reach the text

The Champions mod changes these moves' numbers against Scarlet/Violet:

| Move | Change | Text shipped with it |
| --- | --- | --- |
| Dire Claw | chance 50 → 30 | yes, "30% chance" |
| Iron Head | flinch 30 → 20 | yes, "20% chance" |
| Moonblast | Sp. Atk drop 30 → 10 | yes, "10% chance" |
| Freeze-Dry | freeze 10 → none | yes, no chance stated |
| Make It Rain | accuracy 100 → 95 | yes (text states no accuracy) |
| Crabhammer | accuracy 90 → 95 | no, text states no accuracy |
| Gear Grind | accuracy 85 → 90 | no, text states no accuracy |
| Syrup Bomb | accuracy 85 → 90 | no, text states no accuracy |
| Clangorous Soul | accuracy 100 → never misses | no, text states no accuracy |

Every chance change came with new text. The accuracy changes without text are fine, because none of those texts states an accuracy. The Pokédex and the names list read accuracy from the data (`moveEntry` in `packages/core/src/pokedex-data.ts`, `powerAndAccuracy` in `champions.ts`).

## Every disagreement

None. The check, per move and per text: collect the percentages the text gives as a secondary chance, and compare them as a multiset with the data's secondary chances.

Things that look like disagreements but are not:

| Move(s) | Field | Text says | Data says | Why it is fine |
| --- | --- | --- | --- | --- |
| Bone Rush, Bullet Seed, Icicle Spear, Pin Missile, Rock Blast, Scale Shot, Tail Slap, Water Shuriken | desc | 35% and 15% chance | no secondary | Odds of the hit count, in code |
| Fickle Beam | both | 30% chance | no secondary | Power doubling, in code |
| Electric, Grassy, Misty, Psychic Terrain | desc | 30% chance | no secondary | Secret Power's effect, not the terrain's |
| Thunder, Hurricane | desc | accuracy is 50% | accuracy 70 | Accuracy in sun, not the move's own |
| Thunder, Hurricane | desc | accuracy remains at 70% | accuracy 70 | The move's own accuracy. Agrees. |
| Fissure, Guillotine, Horn Drill | desc | level + 30)% | accuracy 30 | OHKO formula. Agrees. |
| Sheer Cold | desc | X is 30 … 20 otherwise | accuracy 30 | OHKO formula. Agrees. |
| Salt Cure, Spirit Shackle, Syrup Bomb, Eerie Spell, Psychic Noise, Sparkling Aria, Throat Chop; Mortal Spin and Rapid Spin (shortDesc) | some | no number | chance 100 | A certain effect, stated without a number |
| Brave Bird, Double-Edge, Wave Crash, Wood Hammer, Flare Blitz, Volt Tackle | both | 33% | — | Recoil |
| Drain moves, healing moves, Belly Drum, Steel Beam, Attract, Wish, Revival Blessing | shortDesc | 50% / 75% | — | HP, not a chance |

## The rule

### The charted pattern, `/\b(\d+)% chance\b/`

Applied today, it rewrites nothing. A guard test (below) run after it fails on 8 `shortDesc` texts that give a real chance without the word "chance":

| Move | shortDesc | Chance |
| --- | --- | --- |
| Infernal Parade | 30% burn. 2× power if target is already statused. | 30 |
| Axe Kick | 30% confusion. User loses 50% max HP if miss. | 30 |
| Barb Barrage | 50% psn. 2× power if target already poisoned. | 50 |
| Bounce | Bounces turn 1. Hits turn 2. 30% paralyze. | 30 |
| Matcha Gotcha | 20% burn. Recovers 50% dmg dealt. Thaws foe(s). | 20 |
| Shell Side Arm | 20% psn. Physical+contact if it would be stronger. | 20 |
| Sky Attack | Charges, then hits turn 2. 30% flinch. High crit. | 30 |
| Triple Arrows | High crit. Target: 50% -1 Defense, 30% flinch. | 50, 30 |

Six more give a 100% chance the same way, which the guard lets through but a patch would leave stale: Fake Out ("100% flinch chance."), Grav Apple ("100% -1 Def."), Alluring Voice ("100% confuse"), Aura Wheel ("100% +1 Spe."), Burning Jealousy ("100% burns"), Upper Hand ("100% flinch.").

Patching every move with a chance to 37% (and every numeric accuracy to 77) and applying the charted rule: 95 of 121 moves fully fixed, 26 left.

### The proposed pattern

```ts
// A percentage the text gives as a secondary chance: "30% chance", or the shortDesc shorthand
// "30% burn.", "50% psn.", "30% paralyze.", "30% confusion.", "100% confuse", "30% flinch.",
// "100% -1 Def.", "100% +1 Spe.".
const STATED_CHANCE = /\b(\d+)%(?= chance\b| (?:burn|psn|paralyze|confus|flinch|[-+]\d))/g

// The move's own accuracy, where a text states it: Thunder's and Hurricane's "accuracy remains
// at 70%", and Fissure's, Guillotine's and Horn Drill's "(user's level - target's level + 30)%".
// The number alone is matched, so the replacement is just `String(move.accuracy)`.
const STATED_ACCURACY = /(?<=\baccuracy remains at |\btarget's level \+ )(\d+)(?=\)?%)/g
```

Conditions, for each of `desc` and `shortDesc` separately:

1. Chance: rewrite only when `move.secondaries` (filtered to entries with a `chance`) has exactly one entry and `STATED_CHANCE` matches exactly once in that text. Replace the number in the match with that chance.
2. Accuracy: rewrite each `STATED_ACCURACY` match when `move.accuracy` is a number.
3. Apply the rule to Showdown's text first, then `MOVE_CORRECTIONS` (their `replacing` calls look for sentences the rule never touches).

Patching every move with a chance and applying this rule: 108 of 121 fixed, 13 left. Thunder at 80% accuracy and 20% paralysis becomes "Has a 20% chance to paralyze … accuracy is 50% … remains at 80%." The sun accuracy is left alone, as it should be.

### The guard test

The rule must be paired with a test that fails when a text is still stale, so the bump PR waits for a human. For every move with at least one secondary chance, and for each text:

- If `STATED_CHANCE` matches, the stated numbers must equal the data's chances as a multiset.
- If it doesn't match, every chance must be 100.
- And each `STATED_ACCURACY` match must equal `move.accuracy`. Sheer Cold's "X is 30 if the user is an Ice type" should be checked against the accuracy too, as a fixed string.

Moves without a secondary chance are not checked, so the multi-hit odds, Fickle Beam and the terrains never fail it. The flip side: a change to those numbers, which live in code, goes unnoticed. That is the same as today.

With the proposed pattern, this guard passes on 0.10.13 and 0.11.0 as they are.

### What is left for `MOVE_CORRECTIONS`

If a Balance patch changes one of these without new text, the guard fails and a human writes the correction:

- **Two chances**: Fire Fang, Ice Fang, Thunder Fang (10% status, 10% flinch), Triple Arrows (50% Defense drop, 30% flinch). The rule can't tell which number is which.
- **A certain effect with no number in the text**: Salt Cure, Spirit Shackle, Syrup Bomb, Eerie Spell, Psychic Noise, Sparkling Aria, Throat Chop (both texts), and Mortal Spin and Rapid Spin (`shortDesc`). Only matters if one stops being certain.
- **Sheer Cold's accuracy**, which the text gives as a formula with two numbers.
- **Anything in code**: multi-hit odds, Fickle Beam, Tri Attack's and Dire Claw's split between statuses, conditions such as paralysis.

### Misfires

None found. On moves with exactly one secondary chance, every percentage `STATED_CHANCE` matches is that chance, including the ones about a stat stage (Night Daze, Muddy Water and Mud-Slap lower the target's accuracy, and the pattern matches the chance, not the stage) and the ones on the user's own boost (Charge Beam, Flame Charge, Meteor Mash). The guard would catch a future text where a match means something else, because the stated number would stop agreeing with the data.

Watch-outs for whoever builds it:

- Don't widen `STATED_ACCURACY` to any number near "accuracy": Night Daze's, Muddy Water's and Mud-Slap's chances sit right next to the word, and Thunder's and Hurricane's 50% is the accuracy in sun.
- The terrains' 30% and Fickle Beam's 30% are safe only because those moves have no secondary chance. If Champions ever gives one a secondary, the guard will fail rather than misfire, because the counts must agree.

## Rock Slide at 20% flinch and 95% accuracy

Simulated as an override without new text, the way a lagging upstream patch or a MyVGC temporary correction would look:

```js
Dex.mod('champions', { ...mod, Moves: { ...mod.Moves, rockslide: { inherit: true, accuracy: 95, secondary: { chance: 20, volatileStatus: 'flinch' } } } })
```

| Field | Before the rule | After the rule |
| --- | --- | --- |
| shortDesc | 30% chance to make the foe(s) flinch. | 20% chance to make the foe(s) flinch. |
| desc | Has a 30% chance to make the target flinch. | Has a 20% chance to make the target flinch. |
| accuracy | 95 | 95 (no text states it) |

Both the charted and the proposed pattern handle it, and the guard passes afterwards.
