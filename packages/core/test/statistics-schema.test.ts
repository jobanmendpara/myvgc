import { describe, expect, it } from 'vitest'
import {
  type Game,
  type StatisticsTournament,
  type StatisticsView,
  statistics,
  statisticsViewSchema,
} from '../src/schema'

const wolfe = { id: 'o1', displayName: 'Wolfe' }
const filters: StatisticsView['filters'] = {
  regulation: 'M-C',
  season: null,
  from: null,
  to: null,
  eventTier: [],
  setting: null,
  team: null,
}

const game = (number: Game['number'], result: Game['result']): Game => ({
  number,
  brought: ['incineroar', 'rillaboom', 'kingambit', 'amoonguss'],
  leads: ['incineroar', 'rillaboom'],
  opponentBrought: ['urshifu', 'fluttermane', 'tornadus', 'landorus'],
  opponentLeads: ['urshifu', 'tornadus'],
  result,
  notes: '',
})

/** A Tournament whose Rounds have Games with Leads, Brought Pokémon and Game results, and an Opponent's Team. */
const tournament: StatisticsTournament = {
  id: 't1',
  name: 'Regional',
  rounds: [
    {
      id: 'r1',
      phase: 'swiss',
      roundNumber: 1,
      stage: null,
      bye: false,
      result: 'win',
      gameScore: { won: 2, lost: 1 },
      opponent: wolfe,
      games: [game(1, 'win'), game(2, 'loss'), game(3, 'win')],
    },
    {
      id: 'r2',
      phase: 'top-cut',
      roundNumber: null,
      stage: 'top-8',
      bye: false,
      result: 'loss',
      gameScore: null,
      opponent: null,
      games: [],
    },
  ],
  opponentTeams: [
    {
      opponentId: wolfe.id,
      pokemon: ['urshifu', 'fluttermane', 'tornadus'].map((species) => ({ species })),
    },
  ],
}

const viewOf = (tournaments: StatisticsTournament[]): StatisticsView => ({
  filters,
  statistics: statistics(tournaments),
})

describe('the Statistics response schema', () => {
  it('accepts the view counted from Games and an Opponent’s Team, unchanged', () => {
    const view = viewOf([tournament])
    const { statistics: s } = view
    for (const table of [
      s.speciesFaced,
      s.bringRates,
      ...[s.user, s.opponent].flatMap((side) => [side.leadPairs, side.leads, side.brought]),
    ])
      expect(table.rows).not.toHaveLength(0)

    expect(statisticsViewSchema.parse(view)).toStrictEqual(view)
  })

  it('accepts the view counted from no Tournaments', () => {
    const view = viewOf([])
    expect(statisticsViewSchema.parse(view)).toStrictEqual(view)
  })

  it('rejects a bring rate that is a string', () => {
    const view = viewOf([tournament])
    const [first, ...rest] = view.statistics.bringRates.rows
    const broken = {
      ...view,
      statistics: {
        ...view.statistics,
        bringRates: {
          ...view.statistics.bringRates,
          rows: [{ ...first, bringRate: String(first!.bringRate) }, ...rest],
        },
      },
    }
    expect(statisticsViewSchema.safeParse(broken).success).toBe(false)
  })

  it('rejects a view without the Opponent’s side of the tables', () => {
    const withoutOpponent: Partial<StatisticsView['statistics']> = viewOf([tournament]).statistics
    delete withoutOpponent.opponent
    const broken = { filters, statistics: withoutOpponent }
    expect(statisticsViewSchema.safeParse(broken).success).toBe(false)
  })
})
