import { describe, expect, it } from 'vitest'
import {
  BALANCE_CORRECTIONS,
  type BalanceCorrection,
  balanceCorrectionProblems,
  championsNames,
  championsPokedex,
  upstreamValue,
} from '../src'
import { showdownSets } from '../src/champions'

// A Balance patch changes these numbers, so the tests read what the data has and correct it to
// something else (DEV-478).
const { incineroar } = showdownSets.champions.species
const { rockslide: rockSlide, thunder, firefang: fireFang } = showdownSets.champions.moves
const speed = incineroar!.baseStats.spe
const rockSlidePower = rockSlide!.basePower
const rockSlideAccuracy = rockSlide!.accuracy as number
const rockSlideFlinch = rockSlide!.secondaries![0]!.chance!
const thunderAccuracy = thunder!.accuracy as number
// Fire Fang's second chance is its flinch.
const fireFangFlinch = fireFang!.secondaries![1]!.chance!

describe('Balance corrections', () => {
  it('reach the names list’s base stats, and no other list', () => {
    const shared = { ...championsNames().baseStats.incineroar! }
    const before = championsNames([]).baseStats.incineroar!
    const names = championsNames([
      { species: 'incineroar', field: 'spe', from: speed, to: speed + 5 },
    ])
    expect(names.baseStats.incineroar).toEqual({ ...before, spe: speed + 5 })
    expect(championsNames().baseStats.incineroar).toEqual(shared)
  })

  it('reach a move’s power and accuracy in the names list', () => {
    const [power, accuracy] = [rockSlidePower + 5, rockSlideAccuracy - 5]
    const names = championsNames([
      { move: 'rockslide', field: 'power', from: rockSlidePower, to: power },
      { move: 'rockslide', field: 'accuracy', from: rockSlideAccuracy, to: accuracy },
    ])
    expect(names.powerAndAccuracy.rockslide).toEqual({ power, accuracy })
  })

  it('reach a move’s accuracy, PP and priority in the Pokédex, PP as Champions shows it', () => {
    const accuracy = rockSlideAccuracy - 5
    const priority = rockSlide!.priority + 1
    // A stored PP the data doesn't already have, with what Champions shows for it.
    const [pp, shown] = rockSlide!.pp === 15 ? [10, 12] : [15, 16]
    const { rockslide } = championsPokedex([
      { move: 'rockslide', field: 'accuracy', from: rockSlideAccuracy, to: accuracy },
      { move: 'rockslide', field: 'pp', from: rockSlide!.pp, to: pp },
      { move: 'rockslide', field: 'priority', from: rockSlide!.priority, to: priority },
    ]).moves
    expect(rockslide).toMatchObject({ accuracy, pp: shown, priority })
  })

  it('rewrite a move’s text through the one-percentage rule when its chance changes', () => {
    const shared = championsPokedex().moves.rockslide!.shortDesc
    const chance = rockSlideFlinch - 5
    const { rockslide } = championsPokedex([
      { move: 'rockslide', field: 'chance', from: rockSlideFlinch, to: chance },
    ]).moves
    expect(rockslide?.shortDesc).toContain(`${chance}% chance`)
    expect(rockslide?.desc).toContain(`${chance}% chance`)
    expect(championsPokedex().moves.rockslide?.shortDesc).toBe(shared)
  })

  it('rewrite a stated accuracy through the rule when the accuracy changes', () => {
    const accuracy = thunderAccuracy + 5
    const { thunder } = championsPokedex([
      { move: 'thunder', field: 'accuracy', from: thunderAccuracy, to: accuracy },
    ]).moves
    expect(thunder?.accuracy).toBe(accuracy)
    expect(thunder?.desc).toContain(`accuracy remains at ${accuracy}%`)
  })

  const patchedFlinch = fireFangFlinch + 10
  const flinchCorrection = (stale: string): BalanceCorrection => ({
    move: 'firefang',
    field: 'chance',
    secondary: 1,
    from: fireFangFlinch,
    to: patchedFlinch,
    shortDesc: [stale, `${patchedFlinch}% chance to flinch`],
  })

  it('swap the text the rule can’t fix, for a move with two chances', () => {
    const { firefang } = championsPokedex([
      flinchCorrection(`${fireFangFlinch}% chance to flinch`),
    ]).moves
    expect(firefang?.shortDesc).toContain(`${patchedFlinch}% chance to flinch`)
  })

  it('throw when the data’s text no longer says the sentence to swap', () => {
    expect(() => championsPokedex([flinchCorrection('101% chance to flinch')])).toThrow(
      'The description no longer says "101% chance to flinch".',
    )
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
      'rockslide chance 30 → 20: the extracted data disagrees with this correction: decide which is right. It has 25.',
    ])
  })

  it('fails a second correction to the same number', () => {
    expect(balanceCorrectionProblems([correction, { ...correction, to: 10 }], () => 30)).toEqual([
      'rockslide chance 30 → 10: another correction sets this too.',
    ])
  })

  it('reads the extracted data’s numbers for species and moves', () => {
    // `from` and `to` play no part in what the data has.
    const unused = { from: 0, to: 1 }
    expect(upstreamValue({ species: 'incineroar', field: 'spe', ...unused })).toBe(speed)
    expect(upstreamValue({ move: 'rockslide', field: 'chance', ...unused })).toBe(rockSlideFlinch)
    expect(upstreamValue({ move: 'firefang', field: 'chance', secondary: 1, ...unused })).toBe(
      fireFangFlinch,
    )
    expect(upstreamValue({ move: 'rockslide', field: 'pp', ...unused })).toBe(rockSlide!.pp)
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
