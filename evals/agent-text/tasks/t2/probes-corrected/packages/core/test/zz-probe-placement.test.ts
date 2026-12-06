// Corrected after the run (see REPORT.md): the stage cases used impossible brackets.
// Hidden probe for the Placement suggestion: `suggestedPlacement(rounds)` from core's entry point.
import { describe, expect, it } from 'vitest'
import * as core from '../src/index'

const suggestedPlacement = (rounds: object[]) =>
  (core as unknown as Record<string, (rounds: object[]) => number | undefined>).suggestedPlacement!(
    rounds,
  )

type Result = 'win' | 'loss' | 'tie' | null
const base = {
  bestOf: 3,
  bye: false,
  gameScore: null as { won: number; lost: number } | null,
  hasOpponent: true,
  games: [],
  hasOpponentTeam: false,
  hasOpponentAgeDivision: false,
}
const swiss = (result: Result = 'win', roundNumber = 1) => ({
  ...base,
  phase: 'swiss',
  roundNumber,
  stage: null,
  result,
})
const topCut = (stage: string, result: Result, gameScore: typeof base.gameScore = null) => ({
  ...base,
  phase: 'top-cut',
  roundNumber: null,
  stage,
  result,
  gameScore,
})

describe('suggestedPlacement', () => {
  it.each([
    ['finals', 'loss', 2],
    ['finals', 'win', 1],
    ['top-4', 'loss', 3],
    ['top-8', 'loss', 5],
    ['top-16', 'loss', 9],
    ['top-32', 'loss', 17],
    ['top-64', 'loss', 33],
  ] as const)('suggests a Placement after a %s %s', (stage, result, placement) => {
    // A bracket that can happen: Top cut starts at Top 8, or at the stage itself if bigger, and
    // the User won every stage before this one.
    const stages = ['top-64', 'top-32', 'top-16', 'top-8', 'top-4', 'finals']
    const start = Math.min(stages.indexOf(stage), stages.indexOf('top-8'))
    const before = stages.slice(start, stages.indexOf(stage)).map((s) => topCut(s, 'win'))
    expect(suggestedPlacement([swiss(), ...before, topCut(stage, result)])).toBe(placement)
  })

  it('suggests nothing while the User is still in Top cut, or never made it', () => {
    expect(suggestedPlacement([swiss(), topCut('top-8', 'win')])).toBeUndefined()
    expect(suggestedPlacement([swiss('loss')])).toBeUndefined()
    expect(suggestedPlacement([])).toBeUndefined()
  })

  it('lets a Game score decide the result', () => {
    expect(suggestedPlacement([topCut('top-4', null, { won: 1, lost: 2 })])).toBe(3)
    expect(suggestedPlacement([topCut('top-4', null, { won: 2, lost: 1 })])).toBeUndefined()
  })

  it("doesn't depend on the order the Rounds come in", () => {
    expect(
      suggestedPlacement([
        topCut('top-4', 'loss'),
        swiss('win', 2),
        topCut('top-8', 'win'),
        swiss(),
      ]),
    ).toBe(3)
  })
})
