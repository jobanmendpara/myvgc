import { describe, expect, it } from 'vitest'
import { BALANCE_CORRECTIONS, championsPokedex } from '../src'
import { correctedMoveNumbers } from '../src/balance-corrections'
import { modDexes, showdownSets } from '../src/champions'
import { secondaryChances, staleNumbers, trueToNumbers } from '../src/move-numbers'
import { moveText } from '../src/pokedex-data'
import { type DexTable, type DexMove, modDexesOf } from '../src/showdown-dex'
import type { ExtractedMove } from '../src/showdown-set'

const dex = modDexes.champions

const SECRET_POWER =
  "Secret Power's code gives it an added effect, at Secret Power's own 30% chance, by terrain."
const HITS =
  "The battle code rolls a 2-5 hit move's hits: 35% each for two or three, 15% each for four or five."

/**
 * Moves whose text states a chance that isn't a secondary chance in the data, so the guard can't
 * check it: Showdown keeps the number in the move's code. Each is excused only while the move has
 * no secondary chance. One that gets a secondary chance fails the guard, since `trueToNumbers`
 * would rewrite the chance its text states to the new one, which means something else.
 * Each says where the move's number lives.
 */
const CHANCES_IN_CODE: Record<string, string> = {
  ficklebeam: 'Its own base power code rolls the 30% chance that its power doubles.',
  electricterrain: SECRET_POWER,
  grassyterrain: SECRET_POWER,
  mistyterrain: SECRET_POWER,
  psychicterrain: SECRET_POWER,
  bonerush: HITS,
  bulletseed: HITS,
  iciclespear: HITS,
  pinmissile: HITS,
  rockblast: HITS,
  scaleshot: HITS,
  tailslap: HITS,
  watershuriken: HITS,
}

/** The Champions data with some moves overridden, the way an upstream patch arrives. */
function patched(moves: Record<string, Partial<ExtractedMove>>) {
  const set = showdownSets.champions
  const changed = Object.fromEntries(
    Object.entries(moves).map(([id, change]) => [id, { ...set.moves[id]!, ...change }]),
  )
  return modDexesOf({ champions: { ...set, moves: { ...set.moves, ...changed } } }).champions
}

describe('trueToNumbers', () => {
  it('rewrites Rock Slide’s texts when its flinch chance goes to 20% and its accuracy to 95%', () => {
    // The new numbers under the old texts, written out here: a Data bump brings both anew.
    const rockSlide = patched({
      rockslide: {
        accuracy: 95,
        secondaries: [{ chance: 20 }],
        shortDesc: '30% chance to make the foe(s) flinch.',
        desc: 'Has a 30% chance to make the target flinch.',
      },
    }).moves.get('rockslide')
    const text = moveText('rockslide', rockSlide)
    expect(text).toEqual({
      shortDesc: '20% chance to make the foe(s) flinch.',
      desc: 'Has a 20% chance to make the target flinch.',
    })
    expect(staleNumbers(text.desc, [20], 95)).toBeUndefined()
  })

  it.each([
    ['30% burn. 2× power if target is already statused.', '20% burn.'],
    ['Charges, then hits turn 2. 30% flinch. High crit.', '20% flinch.'],
    ['Hits first. First turn out only. 100% flinch chance.', '20% flinch chance.'],
    ['100% chance to lower the target’s Defense by 1.', '20% chance'],
    ['Hits adjacent foes. 100% -1 Def.', '20% -1 Def.'],
  ])('rewrites the shorthand in “%s”', (text, expected) => {
    expect(trueToNumbers(text, [20], 100)).toContain(expected)
  })

  it('rewrites the stated accuracy, but never Thunder’s accuracy in sun', () => {
    const thunder = dex.moves.get('thunder')
    const fresh = trueToNumbers(thunder.desc, [20], 80)
    expect(fresh).toContain('20% chance to paralyze')
    expect(fresh).toContain('accuracy remains at 80%')
    expect(fresh).toContain('accuracy is 50%')
    expect(trueToNumbers(dex.moves.get('fissure').desc, [], 25)).toContain('level + 25)%')
  })

  it('leaves a text alone when the move has two chances or none', () => {
    const fireFang = dex.moves.get('firefang')
    expect(trueToNumbers(fireFang.desc, [20, 10], 95)).toBe(fireFang.desc)
    const fickleBeam = dex.moves.get('ficklebeam')
    expect(trueToNumbers(fickleBeam.desc, [], 100)).toBe(fickleBeam.desc)
  })
})

describe('staleNumbers', () => {
  it.each(['firefang', 'icefang', 'thunderfang', 'triplearrows'])(
    'catches %s when one of its two chances changes without its text',
    (id) => {
      const move = dex.moves.get(id)
      const [first, ...rest] = secondaryChances(move)
      const chances = [first! + 5, ...rest]
      for (const text of [move.shortDesc, move.desc]) {
        const fresh = trueToNumbers(text, chances, move.accuracy)
        expect(staleNumbers(fresh, chances, move.accuracy)).toMatch(/states chances/)
      }
    },
  )

  it('catches a certain effect stated without a number that stops being certain', () => {
    expect(staleNumbers('Lowers the target’s Sp. Atk by 1.', [50], 100)).toMatch(/states chances/)
    expect(staleNumbers('Lowers the target’s Sp. Atk by 1.', [100], 100)).toBeUndefined()
  })

  it('catches a stated accuracy that isn’t the move’s', () => {
    const thunder = dex.moves.get('thunder')
    const accuracy = thunder.accuracy as number
    expect(staleNumbers(thunder.desc, secondaryChances(thunder), accuracy + 5)).toContain(
      `states accuracy ${accuracy}%`,
    )
  })
})

/**
 * The moves whose texts, as the Pokédex shows them, disagree with their numbers, each with why.
 * A move on the `CHANCES_IN_CODE` list is excused for stating a chance while it has none.
 */
function staleTexts(moves: DexTable<DexMove>, ids: readonly string[]): string[] {
  return ids.flatMap((id) => {
    const move = moves.get(id)
    const { chances, accuracy } = correctedMoveNumbers(move, BALANCE_CORRECTIONS)
    const text = moveText(id, move)
    if (id in CHANCES_IN_CODE && chances.length) {
      return [
        `${move.name} has a secondary chance now, so its text's chance may be rewritten to it ` +
          'wrongly: take it off CHANCES_IN_CODE and add a MOVE_CORRECTIONS entry if its text is wrong',
      ]
    }
    const excused = id in CHANCES_IN_CODE
    return (['shortDesc', 'desc'] as const).flatMap((field) => {
      const reason = staleNumbers(text[field], chances, accuracy)
      if (!reason || (excused && reason.startsWith('states chances'))) return []
      return [`${move.name}'s ${field} ${reason}`]
    })
  })
}

describe('staleTexts', () => {
  it('catches a move with no secondary chance whose text states one', () => {
    const moves = patched({
      earthquake: { desc: 'Has a 30% chance to burn the target.' },
    }).moves
    expect(staleTexts(moves, ['earthquake'])).toEqual([
      "Earthquake's desc states chances [30] but the data has []",
    ])
  })

  it('excuses a listed move only while it has no secondary chance', () => {
    expect(staleTexts(dex.moves, ['ficklebeam', 'watershuriken'])).toEqual([])
    const moves = patched({ ficklebeam: { secondaries: [{ chance: 10 }] } }).moves
    expect(staleTexts(moves, ['ficklebeam'])).toEqual([
      "Fickle Beam has a secondary chance now, so its text's chance may be rewritten to it " +
        'wrongly: take it off CHANCES_IN_CODE and add a MOVE_CORRECTIONS entry if its text is wrong',
    ])
  })

  it('catches Sheer Cold when its accuracy changes without its text', () => {
    const sheerCold = dex.moves.get('sheercold')
    expect(sheerCold.desc).toContain('X is 30 if the user is an Ice type and 20 otherwise')
    const moves = patched({ sheercold: { accuracy: 35 } }).moves
    expect(moveText('sheercold', moves.get('sheercold')).desc).toBe(sheerCold.desc)
    expect(staleTexts(moves, ['sheercold'])).toEqual([
      "Sheer Cold's desc states accuracy 30% but the data has 35%",
    ])
  })
})

describe('the Champions data', () => {
  const pokedex = championsPokedex()

  it('gives every move text that agrees with its numbers', () => {
    expect(
      staleTexts(dex.moves, Object.keys(pokedex.moves)),
      'These moves’ texts disagree with their numbers. Add a MOVE_CORRECTIONS entry in ' +
        'packages/core/src/pokedex-data.ts for each one, or, if the chance a text states lives ' +
        'in the move’s code rather than a secondary chance, add the move to CHANCES_IN_CODE in ' +
        'this file, saying where its number lives.',
    ).toEqual([])
  })

  it('excuses only moves that state a chance they have none for', () => {
    const needless = Object.keys(CHANCES_IN_CODE).filter((id) => {
      const move = dex.moves.get(id)
      const { chances, accuracy } = correctedMoveNumbers(move, BALANCE_CORRECTIONS)
      const text = moveText(id, move)
      return !(['shortDesc', 'desc'] as const).some((field) =>
        staleNumbers(text[field], chances, accuracy)?.startsWith('states chances'),
      )
    })
    expect(needless, 'Take these moves off CHANCES_IN_CODE: their texts state no chance.').toEqual(
      [],
    )
  })
})
