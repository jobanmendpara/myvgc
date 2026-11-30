import { readFileSync } from 'node:fs'
import { Dex, type ID, type ModData } from '@pkmn/dex'
import * as championsMod from '@pkmn/mods/champions'
import { describe, expect, it } from 'vitest'
import { championsPokedex } from '../src'
import { modDexes } from '../src/champions'
import { secondaryChances, staleNumbers, trueToNumbers } from '../src/move-numbers'

const dex = modDexes.champions

/** The Champions data with some moves overridden, the way an upstream patch arrives. */
function patched(moves: Record<string, object>) {
  const mod = championsMod as unknown as ModData
  return Dex.mod(
    'champions' as ID,
    {
      ...mod,
      Moves: { ...(mod.Moves as object), ...moves },
    } as ModData,
  )
}

describe('trueToNumbers', () => {
  it('rewrites Rock Slide’s texts when its flinch chance goes to 20% and its accuracy to 95%', () => {
    const rockSlide = patched({
      rockslide: {
        inherit: true,
        accuracy: 95,
        secondary: { chance: 20, volatileStatus: 'flinch' },
      },
    }).moves.get('rockslide')
    const fresh = (text: string) =>
      trueToNumbers(text, secondaryChances(rockSlide), rockSlide.accuracy)
    expect(rockSlide.shortDesc).toContain('30% chance')
    expect(fresh(rockSlide.shortDesc)).toBe('20% chance to make the foe(s) flinch.')
    expect(fresh(rockSlide.desc)).toBe('Has a 20% chance to make the target flinch.')
    expect(staleNumbers(fresh(rockSlide.desc), [20], 95)).toBeUndefined()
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
    expect(staleNumbers(thunder.desc, [30], 80)).toMatch(/states accuracy 70%/)
  })
})

describe('the Champions data', () => {
  const pokedex = championsPokedex()

  it('gives every move text that agrees with its numbers', () => {
    const stale = Object.entries(pokedex.moves).flatMap(([id, entry]) => {
      const move = dex.moves.get(id)
      const chances = secondaryChances(move)
      return (['shortDesc', 'desc'] as const).flatMap((field) => {
        const reason = staleNumbers(entry[field], chances, move.accuracy)
        return reason ? [`${move.name}'s ${field} ${reason}`] : []
      })
    })
    expect(
      stale,
      'These moves’ texts disagree with their numbers. Add a MOVE_CORRECTIONS entry in ' +
        'packages/core/src/pokedex-data.ts for each one.',
    ).toEqual([])
  })

  it('has no Champions mod MyVGC doesn’t know', () => {
    const packageJson = new URL('../node_modules/@pkmn/mods/package.json', import.meta.url)
    const { exports } = JSON.parse(readFileSync(packageJson, 'utf8')) as {
      exports: Record<string, unknown>
    }
    const shipped = Object.keys(exports)
      .map((path) => path.replace(/^\.\//, ''))
      .filter((mod) => mod.startsWith('champions'))
    const unknown = shipped.filter((mod) => !(mod in modDexes))
    expect(
      unknown,
      '@pkmn/mods ships a Champions mod that ChampionsMod (packages/core/src/calendar.ts) ' +
        'doesn’t list, so a new Regulation has probably arrived. Follow ' +
        'docs/wiki/adding-a-regulation.md.',
    ).toEqual([])
  })
})
