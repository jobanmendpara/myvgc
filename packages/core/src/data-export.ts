import { z } from 'zod'
import { teamPokemonSchema } from './build'
import { type Calendar, isOnCalendar } from './calendar'
import { recordIdSchema as recordId } from './client-id'
import { newNoteEntrySchema } from './note-entry'
import { newOpponentSchema } from './opponent'
import { opponentTeamSchema } from './opponent-team'
import { ageDivisionSchema, playerDetailsSchema } from './player-details'
import { ROUND_RESULTS, TOP_CUT_STAGES, TOP_CUT_STAGE_LABELS, roundInputSchema } from './round'
import { regulationSchema, teamSchema } from './team'
import { newTournamentSchema } from './tournament'

/**
 * A Data export (ADR 23): one User's data as versioned JSON, grouped by record as the API shows
 * it, with every id and timestamp kept. It holds the User's Player details but nothing about the
 * account (email, password, sessions).
 */
export const DATA_EXPORT_FORMAT = 'myvgc-export'
/** The version this install writes. Each new kind of User data bumps it, with an upgrade step. */
export const DATA_EXPORT_VERSION = 6

const timestamp = z.iso.datetime('Use a time such as 2026-09-19T10:00:00.000Z.')
const timestamps = { createdAt: timestamp, updatedAt: timestamp }

// Each record is checked with the schema its normal write uses, plus the id and timestamps.
const exportedTeamSchema = teamSchema.extend({ id: recordId, ...timestamps })

const exportedNoteEntrySchema = newNoteEntrySchema.extend({ id: recordId, ...timestamps })

const exportedOpponentSchema = newOpponentSchema.extend({
  id: recordId,
  noteEntries: z.array(exportedNoteEntrySchema),
  ...timestamps,
})

const exportedRoundSchema = roundInputSchema
  // An Opponent's Team and Age Division are exported with their Tournament instead.
  .omit({
    newOpponentId: true,
    newOpponentName: true,
    opponentTeam: true,
    opponentAgeDivision: true,
  })
  .extend({
    id: recordId,
    // Always stored, so totals don't recompute it.
    result: z.enum(ROUND_RESULTS),
    opponentId: recordId.nullable(),
    ...timestamps,
  })

const exportedSnapshotSchema = z.object({
  /** The Team it was copied from, or null once that Team is deleted. */
  teamId: recordId.nullable(),
  name: teamSchema.shape.name,
  regulation: regulationSchema,
  pokemon: teamPokemonSchema,
  snapshotAt: timestamp,
})

const exportedOpponentTeamSchema = z.object({
  id: recordId,
  opponentId: recordId,
  pokemon: opponentTeamSchema.min(1, 'An Opponent’s Team needs at least one Pokémon.'),
  ...timestamps,
})

const exportedOpponentAgeDivisionSchema = z.object({
  id: recordId,
  opponentId: recordId,
  ageDivision: ageDivisionSchema,
  ...timestamps,
})

const exportedTournamentSchema = newTournamentSchema.safeExtend({
  id: recordId,
  regulation: regulationSchema,
  team: exportedSnapshotSchema.nullable(),
  rounds: z.array(exportedRoundSchema),
  opponentTeams: z.array(exportedOpponentTeamSchema),
  opponentAgeDivisions: z.array(exportedOpponentAgeDivisionSchema),
  ...timestamps,
})

/** A Data export in the current version. */
export const dataExportSchema = z.object({
  format: z.literal(DATA_EXPORT_FORMAT),
  version: z.literal(DATA_EXPORT_VERSION),
  exportedAt: timestamp,
  playerDetails: playerDetailsSchema,
  teams: z.array(exportedTeamSchema),
  opponents: z.array(exportedOpponentSchema),
  tournaments: z.array(exportedTournamentSchema),
})

export type DataExport = z.input<typeof dataExportSchema>
/** A Data export once read: trimmed and with defaults filled in, ready to write. */
export type ReadDataExport = z.output<typeof dataExportSchema>
export type ExportedTeam = DataExport['teams'][number]
export type ExportedOpponent = DataExport['opponents'][number]
export type ExportedNoteEntry = ExportedOpponent['noteEntries'][number]
export type ExportedTournament = DataExport['tournaments'][number]
export type ExportedRound = ExportedTournament['rounds'][number]
export type ExportedOpponentTeam = ExportedTournament['opponentTeams'][number]
export type ExportedOpponentAgeDivision = ExportedTournament['opponentAgeDivisions'][number]

/**
 * Steps that upgrade a file by one version, keyed by the version they upgrade from. A file from
 * version 1 when the current version is 6 goes through `1`, `2`, `3`, `4` and then `5`.
 */
const UPGRADES: Record<number, (file: Record<string, unknown>) => Record<string, unknown>> = {
  // Version 2 added Opponent's Teams (ADR 22), which version 1 files never have.
  1: (file) => ({
    ...file,
    tournaments: Array.isArray(file.tournaments)
      ? file.tournaments.map((tournament: unknown) =>
          tournament && typeof tournament === 'object'
            ? { ...tournament, opponentTeams: [] }
            : tournament,
        )
      : file.tournaments,
  }),
  // Version 3 added Player details, which version 2 files never have: blank ones import nothing.
  2: (file) => ({ ...file, playerDetails: {} }),
  // Version 4 added each Team's Replica Team ID, which version 3 Teams never have.
  3: (file) => ({
    ...file,
    teams: Array.isArray(file.teams)
      ? file.teams.map((team: unknown) =>
          team && typeof team === 'object' ? { replicaTeamId: '', ...team } : team,
        )
      : file.teams,
  }),
  // Version 5 renamed the Grassroots Event tier to Local.
  4: (file) => ({
    ...file,
    tournaments: Array.isArray(file.tournaments)
      ? file.tournaments.map((tournament: unknown) =>
          tournament &&
          typeof tournament === 'object' &&
          'eventTier' in tournament &&
          tournament.eventTier === 'grassroots'
            ? { ...tournament, eventTier: 'local' }
            : tournament,
        )
      : file.tournaments,
  }),
  // Version 6 added Opponent's Age Divisions (ADR 30), which version 5 files never have.
  5: (file) => ({
    ...file,
    tournaments: Array.isArray(file.tournaments)
      ? file.tournaments.map((tournament: unknown) =>
          tournament && typeof tournament === 'object'
            ? { ...tournament, opponentAgeDivisions: [] }
            : tournament,
        )
      : file.tournaments,
  }),
}

/** A problem with a Data export, naming the record it is in, such as `Tournament “Worlds”`. */
export interface ImportIssue {
  path: (string | number)[]
  record: string
  message: string
}

const WHOLE_FILE = 'The file'

/** An issue as one line, such as `Tournament “Worlds”, Round 3: Choose Win, Loss or Tie.` */
export const importIssueText = (issue: Pick<ImportIssue, 'record' | 'message'>) =>
  issue.record === WHOLE_FILE ? issue.message : `${issue.record}: ${issue.message}`

/**
 * A read Data export, or why it can't be imported. A refused file whose only problem is a
 * missing Regulation still comes with what was read, so the import can check the rest of it
 * against the account and report every problem at once.
 */
export type ReadDataExportResult =
  | { ok: true; file: ReadDataExport }
  | { ok: false; issues: [ImportIssue, ...ImportIssue[]]; file: ReadDataExport }
  | { ok: false; issues: [ImportIssue, ...ImportIssue[]]; file?: undefined }

const headerSchema = z.object({
  format: z.literal(DATA_EXPORT_FORMAT),
  version: z.number().int().min(1),
})

const fileIssue = (message: string): ReadDataExportResult => ({
  ok: false,
  issues: [{ path: [], record: WHOLE_FILE, message }],
})

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`
const listed = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : (items[0] ?? '')

/**
 * A problem for each record naming a Regulation the install's calendar lacks, led by one summary
 * naming each missing Regulation and how many records use it (ADR 39). The file carries no
 * dates, so only the install's Admin can add the Regulation. Reads the file before its schema is
 * checked, so these come before any other problem.
 */
function missingRegulations(
  file: Record<string, unknown>,
  calendar: Calendar,
  { admin = false }: ReadDataExportOptions,
): ImportIssue[] {
  const issues: ImportIssue[] = []
  const uses = new Map<string, { teams: Set<number>; tournaments: Set<number> }>()
  const check = (
    record: unknown,
    kind: 'teams' | 'tournaments',
    index: number,
    path: (string | number)[],
  ) => {
    const regulation = (record as Record<string, unknown> | null | undefined)?.regulation
    if (typeof regulation !== 'string' || isOnCalendar(calendar, regulation.trim())) return
    const name = regulation.trim()
    const use = uses.get(name) ?? { teams: new Set(), tournaments: new Set() }
    use[kind].add(index)
    uses.set(name, use)
    issues.push({
      path: [...path, 'regulation'],
      record: recordLabel(file, path),
      message: `Regulation ${name} isn’t on this install’s calendar.`,
    })
  }
  const list = (value: unknown) => (Array.isArray(value) ? (value as unknown[]) : [])
  list(file.teams).forEach((team, t) => check(team, 'teams', t, ['teams', t]))
  list(file.tournaments).forEach((tournament, t) => {
    check(tournament, 'tournaments', t, ['tournaments', t])
    const team = (tournament as Record<string, unknown> | null | undefined)?.team
    check(team, 'tournaments', t, ['tournaments', t, 'team'])
  })
  if (!uses.size) return []

  const counted = [...uses].map(([name, { teams, tournaments }]) => {
    const counts = [
      teams.size ? plural(teams.size, 'Team') : '',
      tournaments.size ? plural(tournaments.size, 'Tournament') : '',
    ].filter(Boolean)
    return { name, counts: counts.join(', ') }
  })
  const summary =
    counted.length === 1
      ? `This file uses Regulation ${counted[0]!.name}, which this install’s calendar doesn’t have (${counted[0]!.counts}). Ask this install’s Admin to add it, then import again.`
      : `This file uses Regulations ${listed(counted.map((c) => `${c.name} (${c.counts})`))}, which this install’s calendar doesn’t have. Ask this install’s Admin to add them, then import again.`
  // An Admin can add a Regulation themselves, so is told where.
  const message = admin
    ? `${summary} You can add ${counted.length === 1 ? 'it' : 'them'} on the Admin page.`
    : summary
  return [{ path: [], record: WHOLE_FILE, message }, ...issues]
}

export interface ReadDataExportOptions {
  /** The importing User is an Admin, who can add a missing Regulation on the Admin page. */
  admin?: boolean
}

/**
 * Reads a Data export from any version up to this install's, upgrading older ones. A file from a
 * newer version is refused, as this install can't know what it holds. So is one naming a
 * Regulation the install's calendar lacks, whole (ADR 39); when that is its only problem, the
 * file read is returned too.
 */
export function readDataExport(
  input: unknown,
  calendar: Calendar,
  options: ReadDataExportOptions = {},
): ReadDataExportResult {
  const header = headerSchema.safeParse(input)
  if (!header.success) return fileIssue('This isn’t a MyVGC Data export.')
  const { version } = header.data
  if (version > DATA_EXPORT_VERSION)
    return fileIssue(
      `This file is from a newer version of MyVGC (format version ${version}). Update this install to import it.`,
    )

  let file = input as Record<string, unknown>
  for (let from = version; from < DATA_EXPORT_VERSION; from++) {
    const upgrade = UPGRADES[from]
    if (!upgrade) throw new Error(`No upgrade from Data export version ${from}`)
    file = { ...upgrade(file), version: from + 1 }
  }

  const missing = missingRegulations(file, calendar, options)
  const read = dataExportSchema.safeParse(file)
  if (read.success) {
    const [first, ...more] = missing
    return first
      ? { ok: false, issues: [first, ...more], file: read.data }
      : { ok: true, file: read.data }
  }
  const issues = [
    ...missing,
    ...(read.error?.issues ?? []).map((issue) => {
      const path = issue.path.map((key) => (typeof key === 'number' ? key : String(key)))
      return { path, record: recordLabel(file, path), message: issue.message }
    }),
  ]
  return { ok: false, issues: issues as [ImportIssue, ...ImportIssue[]] }
}

/** What a record is called, from a file that may not be valid. */
const nameOf = (record: unknown, field: string): string | undefined => {
  const value = (record as Record<string, unknown> | undefined)?.[field]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

const itemAt = (list: unknown, index: string | number | undefined): unknown =>
  Array.isArray(list) && typeof index === 'number' ? list[index] : undefined

/**
 * The record a path into a Data export points at, as a User would name it: `Team “Rain”`,
 * `Opponent “Wolfe”, Note entry of 2026-09-19` or `Tournament “Worlds”, Top 8`.
 */
export function recordLabel(file: unknown, path: readonly (string | number)[]): string {
  const [kind, index, child, childIndex] = path
  const named = (what: string, field: string) => {
    const record = itemAt((file as Record<string, unknown> | null)?.[kind as string], index)
    const name = nameOf(record, field)
    return { record, label: name ? `${what} “${name}”` : `${what} ${Number(index) + 1}` }
  }

  if (kind === 'playerDetails') return 'Player details'
  if (kind === 'teams' && typeof index === 'number') return named('Team', 'name').label
  if (kind === 'opponents' && typeof index === 'number') {
    const { record, label } = named('Opponent', 'displayName')
    if (child !== 'noteEntries' || typeof childIndex !== 'number') return label
    const date = nameOf(
      itemAt((record as Record<string, unknown>)?.noteEntries, childIndex),
      'date',
    )
    return `${label}, ${date ? `Note entry of ${date}` : `Note entry ${childIndex + 1}`}`
  }
  if (kind === 'tournaments' && typeof index === 'number') {
    const { record, label } = named('Tournament', 'name')
    if (child !== 'rounds' || typeof childIndex !== 'number') return label
    const round = itemAt((record as Record<string, unknown>)?.rounds, childIndex) as
      Record<string, unknown> | undefined
    const stage = TOP_CUT_STAGES.find((s) => s === round?.stage)
    if (round?.phase === 'top-cut' && stage) return `${label}, ${TOP_CUT_STAGE_LABELS[stage]}`
    if (typeof round?.roundNumber === 'number') return `${label}, Round ${round.roundNumber}`
    return `${label}, Round ${childIndex + 1} in the file`
  }
  return WHOLE_FILE
}

/** The kinds of record an import counts. Aliases count with their Opponent. */
export const IMPORT_KINDS = ['teams', 'opponents', 'noteEntries', 'tournaments', 'rounds'] as const
export type ImportKind = (typeof IMPORT_KINDS)[number]

export const IMPORT_KIND_LABELS: Record<ImportKind, string> = {
  teams: 'Teams',
  opponents: 'Opponents',
  noteEntries: 'Note entries',
  tournaments: 'Tournaments',
  rounds: 'Rounds',
}

/** What the API answers after an import: per kind, how many were added and how many it had. */
export type ImportCounts = Record<ImportKind, { added: number; alreadyThere: number }>
