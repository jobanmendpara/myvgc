import { z } from 'zod'
import { MAX_MOVES, MAX_TEAM_SIZE, type PokemonBuild, showdownId, teamPokemonSchema } from './build'
import { clientIdSchema } from './client-id'

/**
 * A Champions Regulation, by its name, such as `M-C`. The install's calendar lists the ones a
 * Team or Tournament can be tagged with (ADR 39), so schemas only check the name's shape and the
 * API checks it is on the calendar.
 */
export type Regulation = string

export const MAX_REGULATION_NAME_LENGTH = 40

/** A Regulation's name as a write sends it. Whether the install has it is checked by the API. */
export const regulationSchema = z
  .string('Choose a Regulation.')
  .trim()
  .min(1, 'Choose a Regulation.')
  .max(
    MAX_REGULATION_NAME_LENGTH,
    `A Regulation's name can be at most ${MAX_REGULATION_NAME_LENGTH} characters.`,
  )

export const MAX_TEAM_NAME_LENGTH = 100
export const MAX_NOTES_LENGTH = 20_000
/** Six Pokémon with long nicknames and every line filled in stay well under this. */
export const MAX_PASTE_LENGTH = 10_000

const teamName = z
  .string()
  .trim()
  .min(1, 'Give the Team a name.')
  .max(MAX_TEAM_NAME_LENGTH, `Team names can be at most ${MAX_TEAM_NAME_LENGTH} characters.`)

const teamNotes = z
  .string()
  .max(MAX_NOTES_LENGTH, `Notes can be at most ${MAX_NOTES_LENGTH} characters.`)

/** Replica Team IDs seen so far, such as `9TCG84KWXK`, are 10 characters; this leaves room. */
export const MAX_REPLICA_TEAM_ID_LENGTH = 20

/**
 * A Replica Team ID (CONTEXT.md), stored without spaces or hyphens and in capitals, as the game
 * shows it. An empty string means the Team has none. Reading a Team checks IDs with it too.
 */
export const replicaTeamIdSchema = z
  .string()
  .transform((id) => id.replace(/[\s-]+/g, '').toUpperCase())
  .pipe(
    z
      .string()
      .max(
        MAX_REPLICA_TEAM_ID_LENGTH,
        `A Replica Team ID can be at most ${MAX_REPLICA_TEAM_ID_LENGTH} characters.`,
      )
      .regex(/^[A-Z0-9]*$/, 'A Replica Team ID has only letters and digits, such as 9TCG84KWXK.'),
  )

/**
 * A Team's own fields: everything a User sets on it but its Pokémon builds. The API's view, Team
 * creation, the Data export and import, and the Team builder's form copy them with
 * `pickTeamFields`, so none of those list them. A new field still needs its blank value in
 * `BLANK_TEAM_FIELDS` (and a default in `newTeamSchema` if it can be left out), a database column,
 * a new Data export version with an upgrade step (ADR 23), and its input in the web app's
 * `TeamFieldsSection`.
 */
const teamFieldsSchema = z.object({
  name: teamName,
  regulation: regulationSchema,
  notes: teamNotes,
  replicaTeamId: replicaTeamIdSchema,
})

export type TeamFields = z.infer<typeof teamFieldsSchema>

const TEAM_FIELDS = teamFieldsSchema.keyof().options

/** Copies a Team's own fields from any record that has them, such as a database row or a form. */
export function pickTeamFields(source: TeamFields): TeamFields {
  return Object.fromEntries(TEAM_FIELDS.map((field) => [field, source[field]])) as TeamFields
}

/**
 * A new Team's fields before the User fills them in. Its Regulation isn't here: it starts as the
 * current Regulation, which depends on the install's calendar and the day (ADR 39).
 */
export const BLANK_TEAM_FIELDS: Readonly<Omit<TeamFields, 'regulation'>> = {
  name: '',
  notes: '',
  replicaTeamId: '',
}

const { shape } = teamFieldsSchema

/**
 * What a User sends to create a Team: from a paste, or from the Team builder's Pokémon builds. The
 * Team builder sends an ID it picked, so a Team built with no signal can be sent again without
 * making a second Team (ADR 17).
 */
export const newTeamSchema = teamFieldsSchema
  .extend({
    id: clientIdSchema,
    // Every field but the name can be left out, and starts blank. A Regulation left out is the
    // current one, which the API fills in from the install's calendar.
    regulation: shape.regulation.optional(),
    notes: shape.notes.default(BLANK_TEAM_FIELDS.notes),
    replicaTeamId: shape.replicaTeamId.default(BLANK_TEAM_FIELDS.replicaTeamId),
    paste: z
      .string()
      .max(MAX_PASTE_LENGTH, `Pastes can be at most ${MAX_PASTE_LENGTH} characters.`)
      .optional(),
    pokemon: teamPokemonSchema.optional(),
  })
  .refine((team) => (team.paste === undefined) !== (team.pokemon === undefined), {
    message: 'Send either a paste or Pokémon builds.',
    path: ['paste'],
  })

/** The whole Team, which replaces what is saved. Nothing is left to a default. */
export const teamSchema = teamFieldsSchema.extend({ pokemon: teamPokemonSchema })

/**
 * A change to a saved Team. As `teamSchema`, but a Regulation left out keeps the saved one: a Team
 * built before the device had ever had the calendar has none there until the server's answer.
 */
export const teamChangeSchema = teamSchema.extend({ regulation: shape.regulation.optional() })

export type TeamBody = z.infer<typeof teamSchema>
export type NewTeam = z.input<typeof newTeamSchema>

/** What the Team builder sends to have unsaved Pokémon builds judged. A slot may have no species yet. */
export const legalityCheckSchema = z.object({
  regulation: regulationSchema,
  pokemon: z
    .array(
      z.object({
        species: showdownId.nullable(),
        item: showdownId.optional(),
        ability: showdownId.optional(),
        moves: z.array(showdownId).max(MAX_MOVES).optional(),
      }),
    )
    .max(MAX_TEAM_SIZE, `A Team has at most ${MAX_TEAM_SIZE} Pokémon.`),
})

export type LegalityCheck = z.input<typeof legalityCheckSchema>

/** The parts of a Pokémon build legality looks at. */
export type LegalityBuild = z.infer<typeof legalityCheckSchema>['pokemon'][number]

/** Whether a Team breaks a Regulation's rules. MyVGC can't say for a Regulation it has no rules for. */
export type LegalityStatus = 'legal' | 'illegal' | 'unchecked'

/** One rule a Team breaks. */
export interface LegalityProblem {
  /** The field it's about, such as `['pokemon', 2, 'item']`, or `['pokemon']` for the whole Team. */
  path: [string, ...(string | number)[]]
  message: string
}

/** A Team judged against a Regulation. Worked out each time, never stored (ADR 18). */
export interface Legality {
  regulation: Regulation
  status: LegalityStatus
  problems: LegalityProblem[]
}

/** The problems about one Pokémon build. */
export const buildProblems = (legality: Legality, index: number): LegalityProblem[] =>
  legality.problems.filter((problem) => problem.path[1] === index)

/** Of one Pokémon build's problems, those about its move at `move`, to show next to that move. */
export const moveProblems = (problems: LegalityProblem[], move: number): LegalityProblem[] =>
  problems.filter((problem) => problem.path[2] === 'moves' && problem.path[3] === move)

/** Of one Pokémon build's problems, those not about one of its moves. */
export const wholeBuildProblems = (problems: LegalityProblem[]): LegalityProblem[] =>
  problems.filter((problem) => problem.path[2] !== 'moves')

/** The problems about the whole Team, such as Species Clause. */
export const teamProblems = (legality: Legality): LegalityProblem[] =>
  legality.problems.filter((problem) => problem.path.length === 1)

/** Display names for one Pokémon build, looked up from the Champions data. */
export interface PokemonBuildNames {
  species: string
  item?: string
  ability?: string
  nature?: string
  moves: string[]
}

/** A Pokémon build as the API returns it: stored IDs plus their display names. */
export type NamedPokemonBuild = PokemonBuild & { names: PokemonBuildNames }

/** A Team as the API returns it. */
export interface TeamView extends TeamFields {
  id: string
  pokemon: NamedPokemonBuild[]
  /** Judged against its own Regulation. */
  legality: Legality
  createdAt: string
  updatedAt: string
}

/** The largest Teamsheet PDF MyVGC reads. */
export const MAX_TEAMSHEET_MB = 5
export const MAX_TEAMSHEET_BYTES = MAX_TEAMSHEET_MB * 1024 * 1024
export const TEAMSHEET_TOO_LARGE = `The file is larger than ${MAX_TEAMSHEET_MB} MB.`

/** Image types the image reader takes (ADR 24). No HEIC. */
export const TEAM_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export type TeamImageType = (typeof TEAM_IMAGE_TYPES)[number]
/**
 * Most images read together into one Team: a Replica Team's two tabs plus a detail screen for each
 * of its six Pokémon (ADR 24, DEV-122).
 */
export const MAX_TEAM_IMAGES = 8
/**
 * The largest image MyVGC reads, in MiB. Base64 makes 7 MiB about 9.8 MB, under the model API's
 * 10 MB limit per image (ADR 24, DEV-122).
 */
export const MAX_TEAM_IMAGE_MB = 7
export const MAX_TEAM_IMAGE_BYTES = MAX_TEAM_IMAGE_MB * 1024 * 1024
export const TEAM_IMAGE_TOO_LARGE = `Each image can be at most ${MAX_TEAM_IMAGE_MB} MB.`
export const TOO_MANY_TEAM_IMAGES = `Choose at most ${MAX_TEAM_IMAGES} images.`
export const NOT_A_TEAM_IMAGE = 'Choose PNG, JPEG or WebP images.'

/** What reading a Team from a file can do on this install (ADR 24), as the API returns it. */
export interface TeamReadingView {
  /** Whether images can be read: only when an operator set a model provider's key. */
  images: boolean
}

/** An image's type from its first bytes, whatever its name or stated type says. */
export function teamImageType(bytes: Uint8Array): TeamImageType | undefined {
  const starts = (offset: number, ...expected: number[]) =>
    expected.every((byte, at) => bytes[offset + at] === byte)
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (starts(0, 0xff, 0xd8, 0xff)) return 'image/jpeg'
  // "RIFF", four bytes of size, then "WEBP".
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp'
  return undefined
}

/** Something a reader wasn't sure of in a Team it read from a file, shown next to that field. */
export interface ReadFlag {
  /** The field it's about, such as `['pokemon', 2, 'item']`. */
  path: [string, ...(string | number)[]]
  message: string
}

/** A draft Team read from a file (ADR 24), as the API returns it. Nothing is saved yet. */
export interface ReadTeamView {
  name: string
  /** Empty when none was read. */
  replicaTeamId: string
  pokemon: NamedPokemonBuild[]
  flags: ReadFlag[]
}

/** A draft Team read from a Teamsheet uploaded to a Tournament: the Tournament's Regulation is set. */
export interface TournamentTeamsheetDraft extends ReadTeamView {
  regulation: Regulation
}

/**
 * What uploading a Teamsheet to a Tournament answers (ADR 49): `same` when the sheet matches the
 * Tournament's Team snapshot, so nothing changes, or the draft Team to review in the Team builder.
 */
export type TeamsheetUploadView =
  { result: 'same' } | { result: 'draft'; draft: TournamentTeamsheetDraft }

/**
 * The name a Team read from a Tournament's Teamsheet gets when the sheet has none: "<Tournament
 * name> Team", cut to the longest a Team's name can be.
 */
export function defaultTournamentTeamName(tournamentName: string): string {
  const name = `${tournamentName.trim()} Team`
  // Cut by character, not UTF-16 unit, so an emoji is never split in half.
  return Array.from(name).slice(0, MAX_TEAM_NAME_LENGTH).join('').trim()
}
