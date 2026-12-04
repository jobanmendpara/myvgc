import { describe, expect, it } from 'vitest'
import { BALANCE_CORRECTIONS, championsPokedex } from '../src'
import { correctedMoveNumbers } from '../src/balance-corrections'
import { modDexes, showdownSets } from '../src/champions'
import { secondaryChances, staleNumbers, trueToNumbers } from '../src/move-numbers'
import { moveText } from '../src/pokedex-data'
import { modDexesOf } from '../src/showdown-dex'
import type { ExtractedMove } from '../src/showdown-set'

const dex = modDexes.champions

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

describe('the Champions data', () => {
  const pokedex = championsPokedex()

  it('gives every move text that agrees with its numbers', () => {
    const stale = Object.entries(pokedex.moves).flatMap(([id, entry]) => {
      const move = dex.moves.get(id)
      const { chances, accuracy } = correctedMoveNumbers(move, BALANCE_CORRECTIONS)
      return (['shortDesc', 'desc'] as const).flatMap((field) => {
        const reason = staleNumbers(entry[field], chances, accuracy)
        return reason ? [`${move.name}'s ${field} ${reason}`] : []
      })
    })
    expect(
      stale,
      'These moves’ texts disagree with their numbers. Add a MOVE_CORRECTIONS entry in ' +
        'packages/core/src/pokedex-data.ts for each one.',
    ).toEqual([])
  })
})
