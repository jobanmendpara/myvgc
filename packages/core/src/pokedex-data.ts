// The Pokédex's details, built from Showdown's Champions data (DEV-262). Every entry in the
// names list has one, and everything in the Champions data is in the latest mod, so this reads
// that mod alone. Champions' own corrections are applied here, before anything is sent: the
// Balance corrections to a move's numbers first, then the text corrections.
import {
  BALANCE_CORRECTIONS,
  type BalanceCorrection,
  correctedMoveNumbers,
  correctedMoveText,
  replacing,
} from './balance-corrections'
import { championsNames, learnsetOf, modDexes } from './champions'
import { trueToNumbers } from './move-numbers'
import {
  type Described,
  type Pokedex,
  type PokedexItem,
  type PokedexMove,
  type PokedexSpecies,
  championsPp,
} from './pokedex'

const dex = modDexes.champions

type Correction = Partial<Described>

const SHEER_FORCE = [
  'This effect is prevented if the move had a secondary effect removed by the Sheer Force Ability.',
  'This effect still applies if the move had a secondary effect removed by the Sheer Force Ability.',
] as const

/**
 * Texts Showdown leaves stale for Champions: the mod changes how these work in code only, so the
 * Scarlet/Violet text is inherited (DEV-262). Each one is checked by a test; when the pin is
 * bumped, compare the mod's overrides again. A move whose stated chance or accuracy the data no
 * longer matches, and `trueToNumbers` can't rewrite, fails `move-numbers.test.ts` and needs an
 * entry here.
 */
const MOVE_CORRECTIONS: Record<string, (move: Described) => Correction> = {
  // Champions aims it at the user or an adjacent ally.
  milkdrink: () => ({
    shortDesc: 'Heals the user or an ally by 50% of its max HP.',
    desc: 'The user or an adjacent ally restores 1/2 of its maximum HP, rounded half up.',
  }),
  curse: ({ desc }) => ({
    desc: `${desc} If a Ghost type aims it at an ally, it curses a random foe instead.`,
  }),
  // Champions' Disable doesn't stop a move flagged `cantusetwice` the target already chose.
  disable: ({ desc }) => ({
    desc: `${desc} If the target already chose the disabled move this turn, it can't use it, unless the move can't be used twice in a row, such as Gigaton Hammer.`,
  }),
  // Champions changes the target's queued action when Encore starts, so the turn order is sorted
  // again, rather than swapping the move when the target comes to use it.
  encore: ({ desc }) => ({
    desc: `${desc} If the target hasn't moved yet this turn, the move it already chose is replaced at once, so it moves at the repeated move's priority.`,
  }),
  // Champions starts No Retreat's effect even on a Pokémon something else already traps.
  noretreat: ({ desc }) => ({
    desc: replacing(
      desc,
      'Fails if the user has already been prevented from switching by this effect.',
      'Fails if the user has already used this move since it became active.',
    ),
  }),
}

const ABILITY_CORRECTIONS: Record<string, (ability: Described) => Correction> = {
  // Champions clears any trap on it.
  runaway: () => ({
    shortDesc: 'This Pokemon can’t be trapped.',
    desc: 'This Pokemon can always switch out: no move or Ability can trap it.',
  }),
  // Champions' Sheer Force never stops what happens after a move's secondary effects, so every
  // Ability whose text says it does is stale.
  ...Object.fromEntries(
    ['angershell', 'berserk', 'colorchange', 'emergencyexit', 'pickpocket', 'wimpout'].map((id) => [
      id,
      ({ desc }: Described) => ({ desc: replacing(desc, ...SHEER_FORCE) }),
    ]),
  ),
}

/** Both texts, the long one falling back to the short one. */
function descriptions(entry: { shortDesc: string; desc: string }): Described {
  return { shortDesc: entry.shortDesc, desc: entry.desc || entry.shortDesc }
}

function described(text: Described, correct?: (entry: Described) => Correction): Described {
  return { ...text, ...correct?.(text) }
}

const speciesId = (name: string) => dex.species.get(name).id

type DexMove = ReturnType<typeof dex.moves.get>

/**
 * A move's text: its Balance corrections' replacement sentences first, then the numbers it states
 * rewritten from the corrected data (so the text follows a Balance patch whose numbers land
 * before its text), then Champions' own corrections.
 */
export function moveText(
  id: string,
  move: DexMove,
  corrections: readonly BalanceCorrection[] = BALANCE_CORRECTIONS,
): Described {
  const { chances, accuracy } = correctedMoveNumbers(move, corrections)
  const fresh = (text: string) => trueToNumbers(text, chances, accuracy)
  const text = correctedMoveText(id, descriptions(move), corrections)
  return described(
    { shortDesc: fresh(text.shortDesc), desc: fresh(text.desc) },
    MOVE_CORRECTIONS[id],
  )
}

function moveEntry(id: string, corrections: readonly BalanceCorrection[]): PokedexMove {
  const move = dex.moves.get(id)
  const numbers = correctedMoveNumbers(move, corrections)
  return {
    category: move.category,
    pp: championsPp({ pp: numbers.pp, noPPBoosts: move.noPPBoosts }),
    accuracy: numbers.accuracy === true ? null : numbers.accuracy,
    priority: numbers.priority,
    target: move.target,
    contact: !!move.flags.contact,
    ...moveText(id, move, corrections),
  }
}

function itemEntry(id: string, species: Record<string, string>): PokedexItem {
  const item = dex.items.get(id)
  const megas = Object.values(item.megaStone ?? {})
    .map(speciesId)
    .filter((mega) => mega in species)
  return { ...descriptions(item), ...(megas.length ? { megas } : {}) }
}

/** Packs each distinct learnset once, as indexes into a list of move IDs. */
function learnsetPacker(moves: Record<string, string>) {
  const moveIds = Object.keys(moves)
  const moveIndex = new Map(moveIds.map((id, index) => [id, index]))
  const lists: number[][] = []
  const listIndex = new Map<Record<string, unknown>, number>()
  return {
    learnsets: { moves: moveIds, lists },
    add(learnset: Record<string, unknown> | undefined): number | undefined {
      if (!learnset) return undefined
      let index = listIndex.get(learnset)
      if (index === undefined) {
        index = lists.length
        lists.push(
          Object.keys(learnset)
            .map((move) => moveIndex.get(move))
            .filter((move) => move !== undefined),
        )
        listIndex.set(learnset, index)
      }
      return index
    },
  }
}

function speciesEntry(
  id: string,
  names: Record<string, string>,
  pack: ReturnType<typeof learnsetPacker>,
): PokedexSpecies {
  const species = dex.species.get(id)
  const base = dex.species.get(species.baseSpecies)
  const forms = [base.id, ...(base.otherFormes ?? []).map(speciesId)].filter(
    (form) => form in names,
  )
  const { H: hidden, ...slots } = species.abilities
  const megaStone = species.requiredItem && dex.items.get(species.requiredItem)
  const learnset = pack.add(learnsetOf('champions', species))
  return {
    weightkg: species.weightkg,
    abilities: Object.values(slots)
      .filter((ability) => ability)
      .map((ability) => dex.abilities.get(ability).id),
    ...(hidden ? { hiddenAbility: dex.abilities.get(hidden).id } : {}),
    baseSpecies: forms[0] ?? id,
    forms,
    ...(megaStone?.megaStone ? { megaStone: megaStone.id } : {}),
    ...(learnset === undefined ? {} : { learnset }),
  }
}

let pokedex: Pokedex | undefined

/**
 * The Pokédex's details for every species and form, move, item and ability in the names list:
 * descriptions, move fields with Champions' PP, weights, ability slots, forms, Mega Stones and
 * learnsets. About 78 KB gzipped. Move fields and text carry the Balance corrections. Built once,
 * on first use; tests pass their own corrections and get a fresh Pokédex.
 */
export function championsPokedex(
  corrections: readonly BalanceCorrection[] = BALANCE_CORRECTIONS,
): Pokedex {
  if (corrections !== BALANCE_CORRECTIONS) return buildPokedex(corrections)
  pokedex ??= buildPokedex(corrections)
  return pokedex
}

function buildPokedex(corrections: readonly BalanceCorrection[]): Pokedex {
  const names = championsNames(corrections)
  const pack = learnsetPacker(names.moves)
  const byId = <T>(table: Record<string, string>, entry: (id: string) => T) =>
    Object.fromEntries(Object.keys(table).map((id) => [id, entry(id)]))
  return {
    species: byId(names.species, (id) => speciesEntry(id, names.species, pack)),
    moves: byId(names.moves, (id) => moveEntry(id, corrections)),
    items: byId(names.items, (id) => itemEntry(id, names.species)),
    abilities: byId(names.abilities, (id) =>
      described(descriptions(dex.abilities.get(id)), ABILITY_CORRECTIONS[id]),
    ),
    learnsets: pack.learnsets,
  }
}
