import { z } from 'zod'
import { type Rate, appliedFiltersSchema, rate, tally } from './dashboard'
import { type OpponentTeamView, opponentTeamOf } from './opponent-team'
import {
  GAME_NUMBERS,
  ROUND_PHASES,
  ROUND_RESULTS,
  type RoundResult,
  type RoundView,
  TOP_CUT_STAGES,
  type Tally,
  tallyResult,
} from './round'

/** A Round as Statistics need it. */
export type StatisticsRound = RoundListing & Pick<RoundView, 'bye' | 'games'>

/** A Tournament as Statistics need it: its Rounds and the species of its Opponent's Teams. */
export interface StatisticsTournament {
  id: string
  name: string
  /** In the order they were played. */
  rounds: StatisticsRound[]
  opponentTeams: { opponentId: OpponentTeamView['opponentId']; pokemon: { species: string }[] }[]
}

/** Why a Round or Game was left out of a table, as it reads after "7 have". */
const LEFT_OUT = {
  noOpponentTeam: 'no Opponent’s Team',
  noResult: 'no Game result',
  noLeads: 'no Leads',
  oneLead: 'only one Lead',
  noBrought: 'no Brought Pokémon',
} as const
export type LeftOutReason = keyof typeof LEFT_OUT

/** The reasons each table can leave a Round or Game out for. */
const FACED_REASONS = ['noOpponentTeam'] as const
const LEAD_PAIR_REASONS = ['noResult', 'noLeads', 'oneLead'] as const
const LEAD_REASONS = ['noResult', 'noLeads'] as const
const BROUGHT_REASONS = ['noResult', 'noBrought'] as const
const BRING_RATE_REASONS = ['noResult', 'noOpponentTeam', 'noBrought'] as const

type FacedReason = (typeof FACED_REASONS)[number]
type LeadPairReason = (typeof LEAD_PAIR_REASONS)[number]
type LeadReason = (typeof LEAD_REASONS)[number]
type BroughtReason = (typeof BROUGHT_REASONS)[number]
type BringRateReason = (typeof BRING_RATE_REASONS)[number]

const nonNegativeInt = z.int().nonnegative()
const share = z.number().min(0).max(1)

/**
 * A Round or Game a Statistics row counted: the Round's id, and the Game's number when the
 * table counts Games. The Round is looked up in `Statistics.rounds`.
 */
const countedSchema = z.object({
  round: z.string(),
  game: z.literal(GAME_NUMBERS).optional(),
  /** On a bring-rate row: whether the species was Brought in that Game. */
  brought: z.boolean().optional(),
})
export type Counted = z.output<typeof countedSchema>

/** A Round behind a Statistics row, with its Tournament and its Game results. */
const countedRoundSchema = z.object({
  id: z.string(),
  tournament: z.object({ id: z.string(), name: z.string() }),
  phase: z.enum(ROUND_PHASES),
  roundNumber: z.int().nullable(),
  stage: z.enum(TOP_CUT_STAGES).nullable(),
  result: z.enum(ROUND_RESULTS),
  gameScore: z.object({ won: nonNegativeInt, lost: nonNegativeInt }).nullable(),
  opponent: z.object({ id: z.string(), displayName: z.string() }).nullable(),
  games: z.array(
    z.object({ number: z.literal(GAME_NUMBERS), result: z.enum(ROUND_RESULTS).nullable() }),
  ),
})
export type CountedRound = z.output<typeof countedRoundSchema>

/** What a Round shows when it is listed behind a Statistics row: where it was, who, and how. */
type RoundListing = Omit<CountedRound, 'tournament' | 'games'>

/**
 * How many Rounds or Games a table counted, out of how many, and how many were left out for
 * each reason.
 */
function coverageSchema<Reason extends LeftOutReason>(reasons: readonly Reason[]) {
  const shape = { counted: nonNegativeInt, of: nonNegativeInt } as Record<
    'counted' | 'of' | Reason,
    typeof nonNegativeInt
  >
  for (const reason of reasons) shape[reason] = nonNegativeInt
  return z.object(shape)
}
/**
 * A table's coverage while it is counted. Zod can't infer this for any `Reason`, so it is
 * written out; `statistics()` returning `Statistics` checks it against `coverageSchema`.
 */
export type Coverage<Reason extends LeftOutReason> = { counted: number; of: number } & Record<
  Reason,
  number
>

/**
 * A Statistics table: per species (or Lead pair), its record, how many Rounds or Games it was
 * counted in, and which ones, in the order the Tournaments were given and then as played.
 */
function tableSchema<S extends z.ZodType, Reason extends LeftOutReason>(
  species: S,
  reasons: readonly Reason[],
) {
  return z.object({
    /** Largest sample first. */
    rows: z.array(
      z.object({
        species,
        played: nonNegativeInt,
        wins: nonNegativeInt,
        losses: nonNegativeInt,
        ties: nonNegativeInt,
        winRate: share.nullable(),
        counted: z.array(countedSchema),
      }),
    ),
    coverage: coverageSchema(reasons),
  })
}

/**
 * A row of the bring-rate table: a species on an Opponent's Team, the Games played against that
 * Team, and in how many of them the species was Brought.
 */
const bringRateRowSchema = z.object({
  species: z.string(),
  played: nonNegativeInt,
  brought: nonNegativeInt,
  bringRate: share,
  /** Every Game played against a Team holding the species, saying whether it was Brought. */
  counted: z.array(countedSchema),
})
export type BringRateRow = z.output<typeof bringRateRowSchema>

/** The tables counted once for each side of the Games: the User's and the Opponent's. */
const sideStatisticsSchema = z.object({
  /** Per Lead pair, counting Games. Each pair is in alphabetical order. */
  leadPairs: tableSchema(z.tuple([z.string(), z.string()]), LEAD_PAIR_REASONS),
  /** Per species that was one of the side's Leads, counting Games. */
  leads: tableSchema(z.string(), LEAD_REASONS),
  /** Per species the side Brought, counting Games. */
  brought: tableSchema(z.string(), BROUGHT_REASONS),
})
export type SideStatistics = z.output<typeof sideStatisticsSchema>

const statisticsSchema = z.object({
  /** Per species on an Opponent's Team, counting Rounds. */
  speciesFaced: tableSchema(z.string(), FACED_REASONS),
  /** Per species on an Opponent's Team or Brought against it, how often it was Brought, counting Games. */
  bringRates: z.object({
    rows: z.array(bringRateRowSchema),
    coverage: coverageSchema(BRING_RATE_REASONS),
  }),
  /** The User's side of the Games. */
  user: sideStatisticsSchema,
  /** The Opponent's side of the Games, counted the same way. */
  opponent: sideStatisticsSchema,
  /** Every Round the tables could count (all but Byes), by id, to list what a row counts. */
  rounds: z.record(z.string(), countedRoundSchema),
})
export type Statistics = z.output<typeof statisticsSchema>

/**
 * What the Statistics endpoint answers: the tables and the filters it applied. The API's tests
 * check its answers against it and the web app parses them with it, so the two can't drift.
 */
export const statisticsViewSchema = z.object({
  filters: appliedFiltersSchema.extend({ team: z.uuid().nullable() }),
  statistics: statisticsSchema,
})
export type StatisticsView = z.output<typeof statisticsViewSchema>

/** A row and a table as they are counted. `statistics()` returns them as `Statistics` says. */
type StatisticsRow<S> = Rate & { species: S; played: number; counted: Counted[] }
interface StatisticsTable<S, Reason extends LeftOutReason> {
  rows: StatisticsRow<S>[]
  coverage: Coverage<Reason>
}

const played = (t: Tally) => t.wins + t.losses + t.ties

/** Largest sample first, then by key. */
const bySample = <T>(entries: [string, T][], playedOf: (entry: T) => number) =>
  entries.sort(([a, x], [b, y]) => playedOf(y) - playedOf(x) || a.localeCompare(b))

/** How many Rounds or Games a table counted, and why it left the others out. */
abstract class Covered<Reason extends LeftOutReason> {
  protected readonly coverage: Coverage<Reason>

  constructor(reasons: readonly Reason[]) {
    const leftOut = Object.fromEntries(reasons.map((reason) => [reason, 0])) as Record<
      Reason,
      number
    >
    this.coverage = { counted: 0, of: 0, ...leftOut }
  }

  leaveOut(reason: Reason) {
    this.coverage.of++
    this.coverage[reason]++
  }

  protected countOne() {
    this.coverage.of++
    this.coverage.counted++
  }
}

/** A table being counted: a tally per row, and its coverage. */
class Table<S, Reason extends LeftOutReason> extends Covered<Reason> {
  private readonly byKey = new Map<string, { species: S; tally: Tally; counted: Counted[] }>()

  /** Counts one Round or Game with this result in the row of each of its species or pairs. */
  count(subjects: S[], result: RoundResult, counted: Counted) {
    this.countOne()
    for (const species of subjects) {
      const key = String(species)
      const entry = this.byKey.get(key) ?? { species, tally: tally(), counted: [] }
      tallyResult(entry.tally, result)
      entry.counted.push(counted)
      this.byKey.set(key, entry)
    }
  }

  read(): StatisticsTable<S, Reason> {
    const rows = bySample([...this.byKey.entries()], (entry) => played(entry.tally)).map(
      ([, { species, tally: t, counted }]) => ({
        species,
        played: played(t),
        ...rate(t),
        counted,
      }),
    )
    return { rows, coverage: this.coverage }
  }
}

/**
 * The bring-rate table being counted: per species on an Opponent's Team or Brought against it,
 * the Games played against that Team and the Games it was Brought in.
 */
class BringRates extends Covered<BringRateReason> {
  private readonly bySpecies = new Map<
    string,
    { played: number; brought: number; counted: Counted[] }
  >()

  /** Counts one Game against a Team holding these species, in which these were Brought. */
  count(team: string[], brought: string[], counted: Counted) {
    this.countOne()
    for (const species of new Set(team)) {
      const entry = this.bySpecies.get(species) ?? { played: 0, brought: 0, counted: [] }
      const wasBrought = brought.includes(species)
      entry.played++
      if (wasBrought) entry.brought++
      entry.counted.push({ ...counted, brought: wasBrought })
      this.bySpecies.set(species, entry)
    }
  }

  read(): Statistics['bringRates'] {
    const rows = bySample([...this.bySpecies.entries()], (entry) => entry.played).map(
      ([species, entry]) => ({ species, ...entry, bringRate: entry.brought / entry.played }),
    )
    return { rows, coverage: this.coverage }
  }
}

/** The Lead pair, single Lead and Brought Pokémon tables for one side of a Game. */
class Side {
  readonly leadPairs = new Table<[string, string], LeadPairReason>(LEAD_PAIR_REASONS)
  readonly leads = new Table<string, LeadReason>(LEAD_REASONS)
  readonly brought = new Table<string, BroughtReason>(BROUGHT_REASONS)

  /** Counts one Game by this side's Leads and Brought Pokémon. */
  count(leads: string[], brought: string[], result: RoundResult | null, counted: Counted) {
    if (!result) {
      for (const table of [this.leadPairs, this.leads, this.brought]) table.leaveOut('noResult')
      return
    }
    const [first, second] = [...leads].sort()
    if (!first) this.leadPairs.leaveOut('noLeads')
    else if (!second) this.leadPairs.leaveOut('oneLead')
    else this.leadPairs.count([[first, second]], result, counted)
    if (leads.length) this.leads.count(leads, result, counted)
    else this.leads.leaveOut('noLeads')
    if (brought.length) this.brought.count(brought, result, counted)
    else this.brought.leaveOut('noBrought')
  }

  read(): SideStatistics {
    return {
      leadPairs: this.leadPairs.read(),
      leads: this.leads.read(),
      brought: this.brought.read(),
    }
  }
}

/**
 * What the recorded Opponent's Teams and Games say about how the User plays, from Tournaments
 * that have already been filtered. Byes are left out; Ties count as played but not won.
 */
export function statistics(tournaments: StatisticsTournament[]): Statistics {
  const faced = new Table<string, FacedReason>(FACED_REASONS)
  const mine = new Side()
  const theirs = new Side()
  const bringRates = new BringRates(BRING_RATE_REASONS)
  const rounds: Record<string, CountedRound> = {}

  for (const t of tournaments) {
    /** Games to count in the bring-rate table, once the species Brought at this Tournament are known. */
    const pending: { opponentId: string; brought: string[]; counted: Counted }[] = []
    /** Per Opponent's Team, its recorded species and those its Opponent Brought in a counted Game. */
    const speciesOf = new Map<string, Set<string>>()
    for (const r of t.rounds) {
      if (r.bye) continue
      const { id, phase, roundNumber, stage, result, gameScore, opponent } = r
      rounds[id] = {
        id,
        tournament: { id: t.id, name: t.name },
        phase,
        roundNumber,
        stage,
        result,
        gameScore,
        opponent,
        games: r.games.map((g) => ({ number: g.number, result: g.result })),
      }

      const team = opponentTeamOf(t.opponentTeams, r.opponent?.id)
      if (team)
        faced.count(
          team.pokemon.map((p) => p.species),
          r.result,
          { round: id },
        )
      else faced.leaveOut('noOpponentTeam')

      for (const game of r.games) {
        const counted = { round: id, game: game.number }
        mine.count(game.leads, game.brought, game.result, counted)
        theirs.count(game.opponentLeads, game.opponentBrought, game.result, counted)
        if (!game.result) bringRates.leaveOut('noResult')
        else if (!team) bringRates.leaveOut('noOpponentTeam')
        else if (!game.opponentBrought.length) bringRates.leaveOut('noBrought')
        else {
          pending.push({ opponentId: team.opponentId, brought: game.opponentBrought, counted })
          const species =
            speciesOf.get(team.opponentId) ?? new Set(team.pokemon.map((p) => p.species))
          for (const s of game.opponentBrought) species.add(s)
          speciesOf.set(team.opponentId, species)
        }
      }
    }

    // A species Brought at this Tournament counts as on that Team for every counted Game against
    // it, even when the recorded Team misses it. The stored Team never changes.
    for (const { opponentId, brought, counted } of pending)
      bringRates.count([...(speciesOf.get(opponentId) ?? [])], brought, counted)
  }

  return {
    speciesFaced: faced.read(),
    bringRates: bringRates.read(),
    user: mine.read(),
    opponent: theirs.read(),
    rounds,
  }
}

/** A table's coverage line, such as "Based on 34 of 41 Rounds, 7 have no Opponent’s Team". */
export function describeCoverage(
  { counted, of, ...leftOut }: Coverage<never> & Partial<Record<LeftOutReason, number>>,
  unit: 'Rounds' | 'Games',
): string {
  if (!of) return `No ${unit} yet`
  const noun = of === 1 ? unit.slice(0, -1) : unit
  if (counted === of) return of === 1 ? `Based on 1 ${noun}` : `Based on all ${of} ${unit}`
  const reasons = (Object.entries(leftOut) as [LeftOutReason, number][])
    .filter(([, n]) => n)
    .map(([reason, n]) => `${n} ${n === 1 ? 'has' : 'have'} ${LEFT_OUT[reason]}`)
  return [`Based on ${counted} of ${of} ${noun}`, ...reasons].join(', ')
}
