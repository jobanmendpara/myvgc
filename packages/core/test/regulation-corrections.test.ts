import { describe, expect, it } from 'vitest'
import {
  REGULATION_CORRECTIONS,
  type RegulationCorrection,
  regulationCorrectionProblems,
  upstreamRegulationEntry,
} from '../src'

describe('the Regulation corrections’ expiry test', () => {
  const correction: RegulationCorrection = { mod: 'championsregmb', kind: 'move', id: 'slash' }
  const problems = (isNonstandard: string | null, exists = true) =>
    regulationCorrectionProblems([correction], () => ({ id: 'slash', exists, isNonstandard }))

  it('passes while @pkmn still allows the entry in the Regulation', () => {
    expect(problems(null)).toEqual([])
  })

  it('fails once @pkmn takes it out of the Regulation too', () => {
    expect(problems('Future')).toEqual([
      'move slash in championsregmb: @pkmn has this now: remove the correction.',
    ])
  })

  it('fails a correction that names nothing in @pkmn’s data', () => {
    expect(
      regulationCorrectionProblems(
        [{ mod: 'championsregmb', kind: 'ability', id: 'slash' }],
        upstreamRegulationEntry,
      ),
    ).toEqual(["ability slash in championsregmb: @pkmn's data has no such ability."])
  })

  it('fails a second correction naming the same entry', () => {
    expect(
      regulationCorrectionProblems([correction, correction], () => ({
        id: 'slash',
        exists: true,
        isNonstandard: null,
      })),
    ).toEqual(['move slash in championsregmb: another correction names this too.'])
  })

  it('reads whether @pkmn allows a move or ability in a mod', () => {
    expect(upstreamRegulationEntry(correction)).toMatchObject({ id: 'slash', exists: true })
    expect(
      upstreamRegulationEntry({ mod: 'championsregmb', kind: 'ability', id: 'auraguard' }),
    ).toMatchObject({ id: 'auraguard', exists: true })
    // Hidden Power isn't in Champions at all.
    expect(
      upstreamRegulationEntry({ mod: 'championsregmb', kind: 'move', id: 'hiddenpower' })
        .isNonstandard,
    ).toBeTruthy()
  })

  it('passes for every Regulation correction in the table', () => {
    expect(regulationCorrectionProblems(REGULATION_CORRECTIONS, upstreamRegulationEntry)).toEqual(
      [],
    )
  })
})
