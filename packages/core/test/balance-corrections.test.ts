import { describe, expect, it } from 'vitest'
import {
  BALANCE_CORRECTIONS,
  type BalanceCorrection,
  balanceCorrectionProblems,
  championsNames,
  championsPokedex,
  upstreamValue,
} from '../src'

describe('Balance corrections', () => {
  it('reach the names list’s base stats', () => {
    const names = championsNames([{ species: 'incineroar', field: 'spe', from: 60, to: 65 }])
    expect(names.baseStats.incineroar).toEqual({
      hp: 95,
      atk: 115,
      def: 90,
      spa: 80,
      spd: 90,
      spe: 65,
    })
    expect(championsNames().baseStats.incineroar?.spe).toBe(60)
  })

  it('reach a move’s power and accuracy in the names list', () => {
    const names = championsNames([
      { move: 'rockslide', field: 'power', from: 75, to: 80 },
      { move: 'rockslide', field: 'accuracy', from: 90, to: 95 },
    ])
    expect(names.powerAndAccuracy.rockslide).toEqual({ power: 80, accuracy: 95 })
  })

  it('reach a move’s accuracy, PP and priority in the Pokédex, PP as Champions shows it', () => {
    const { rockslide } = championsPokedex([
      { move: 'rockslide', field: 'accuracy', from: 90, to: 95 },
      { move: 'rockslide', field: 'pp', from: 10, to: 15 },
      { move: 'rockslide', field: 'priority', from: 0, to: 1 },
    ]).moves
    expect(rockslide).toMatchObject({ accuracy: 95, pp: 16, priority: 1 })
  })

  it('rewrite a move’s text through the one-percentage rule when its chance changes', () => {
    const { rockslide } = championsPokedex([
      { move: 'rockslide', field: 'chance', from: 30, to: 20 },
    ]).moves
    expect(rockslide?.shortDesc).toContain('20% chance')
    expect(rockslide?.desc).toContain('20% chance')
    expect(championsPokedex().moves.rockslide?.shortDesc).toContain('30% chance')
  })

  it('rewrite a stated accuracy through the rule when the accuracy changes', () => {
    const { thunder } = championsPokedex([
      { move: 'thunder', field: 'accuracy', from: 70, to: 80 },
    ]).moves
    expect(thunder?.accuracy).toBe(80)
    expect(thunder?.desc).toContain('accuracy remains at 80%')
  })

  it('swap the text the rule can’t fix, for a move with two chances', () => {
    const { firefang } = championsPokedex([
      {
        move: 'firefang',
        field: 'chance',
        secondary: 1,
        from: 10,
        to: 20,
        shortDesc: ['10% chance to flinch', '20% chance to flinch'],
      },
    ]).moves
    expect(firefang?.shortDesc).toContain('20% chance to flinch')
  })

  it('throw when the data’s text no longer says the sentence to swap', () => {
    expect(() =>
      championsPokedex([
        {
          move: 'firefang',
          field: 'chance',
          secondary: 1,
          from: 10,
          to: 20,
          shortDesc: ['50% chance to flinch', '20% chance to flinch'],
        },
      ]),
    ).toThrow('The description no longer says "50% chance to flinch".')
  })

  it('throw when a chance correction doesn’t say which of two secondary effects it sets', () => {
    expect(() =>
      championsPokedex([{ move: 'firefang', field: 'chance', from: 10, to: 20 }]),
    ).toThrow('must name one of its 2 secondary effects with a chance')
  })
})

describe('the expiry test', () => {
  const correction: BalanceCorrection = { move: 'rockslide', field: 'chance', from: 30, to: 20 }
  const problems = (upstream: number | undefined) =>
    balanceCorrectionProblems([correction], () => upstream)

  it('passes while the data still has the old number', () => {
    expect(problems(30)).toEqual([])
  })

  it('fails once the data has the patched number', () => {
    expect(problems(20)).toEqual([
      'rockslide chance 30 → 20: the Data bump has this now: remove the correction.',
    ])
  })

  it('fails when the data has some other number', () => {
    expect(problems(25)).toEqual([
      'rockslide chance 30 → 20: the Data bump disagrees with this correction: decide which is right. The data has 25.',
    ])
  })

  it('fails a second correction to the same number', () => {
    expect(balanceCorrectionProblems([correction, { ...correction, to: 10 }], () => 30)).toEqual([
      'rockslide chance 30 → 10: another correction sets this too.',
    ])
  })

  it('reads the extracted data’s numbers for species and moves', () => {
    expect(upstreamValue({ species: 'incineroar', field: 'spe', from: 60, to: 65 })).toBe(60)
    expect(upstreamValue(correction)).toBe(30)
    expect(
      upstreamValue({ move: 'firefang', field: 'chance', secondary: 1, from: 10, to: 20 }),
    ).toBe(10)
    expect(upstreamValue({ move: 'rockslide', field: 'pp', from: 10, to: 15 })).toBe(10)
  })

  it('fails a correction that names nothing in the data', () => {
    expect(
      balanceCorrectionProblems(
        [{ species: 'rock slide', field: 'spe', from: 1, to: 2 }],
        upstreamValue,
      ),
    ).toEqual(['rock slide spe 1 → 2: the extracted data has no such species or move.'])
  })

  it('passes for every Balance correction in the table', () => {
    expect(balanceCorrectionProblems(BALANCE_CORRECTIONS, upstreamValue)).toEqual([])
  })
})
