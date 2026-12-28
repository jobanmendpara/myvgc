import {
  BLANK_TEAM_FIELDS,
  type LegalityCheck,
  MAX_MOVES,
  type NamedPokemonBuild,
  type ReadTeamView,
  type Regulation,
  type StatPoints,
  type TeamBody,
  type TeamFields,
  type TeamView,
  pickTeamFields,
  randomTeamName,
  teamChangeSchema,
} from '@myvgc/core/schema'

/** One slot's Pokémon build while it's being edited. Moves always has a place for each move. */
export interface BuildDraft {
  /** Keeps a slot's identity on screen while it moves around. Never sent. */
  key: number
  species: string | null
  nickname: string
  gender: '' | 'M' | 'F'
  item: string | null
  ability: string | null
  nature: string
  moves: (string | null)[]
  statPoints: StatPoints
  /** What the reader wasn't sure of, for a slot read from a file (ADR 24). Never sent. */
  readFlags: string[]
}

export interface TeamDraft extends TeamFields {
  pokemon: BuildDraft[]
  /**
   * What the reader wasn't sure of about the Team as a whole, such as its Replica Team ID, for a
   * Team read from a file (ADR 24). Never sent.
   */
  readFlags: string[]
}

let nextKey = 0

export function blankBuild(): BuildDraft {
  return {
    key: nextKey++,
    species: null,
    nickname: '',
    gender: '',
    item: null,
    ability: null,
    nature: '',
    moves: Array<null>(MAX_MOVES).fill(null),
    statPoints: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    readFlags: [],
  }
}

function buildToDraft(build: NamedPokemonBuild): BuildDraft {
  return {
    ...blankBuild(),
    species: build.species,
    nickname: build.nickname ?? '',
    gender: build.gender ?? '',
    item: build.item ?? null,
    ability: build.ability ?? null,
    nature: build.nature ?? '',
    moves: Array.from({ length: MAX_MOVES }, (_, index) => build.moves[index] ?? null),
    statPoints: { ...build.statPoints },
  }
}

/**
 * A new Team's fields on any form that makes one: blank, but for a random name and the current
 * Regulation, as the install's calendar last said (`useCurrentRegulation`).
 */
export function newTeamFields(regulation: Regulation): TeamFields {
  return { ...BLANK_TEAM_FIELDS, name: randomTeamName(), regulation }
}

/** The form for an existing Team. */
export function teamToDraft(team: TeamView): TeamDraft {
  return { ...pickTeamFields(team), pokemon: team.pokemon.map(buildToDraft), readFlags: [] }
}

/** The form for a new Team: blank but for a random name, in the current Regulation. */
export function newTeamDraft(regulation: Regulation): TeamDraft {
  return { ...newTeamFields(regulation), pokemon: [], readFlags: [] }
}

/**
 * The form for a Team read from a file, each slot carrying what the reader wasn't sure of about
 * its Pokémon, and the Team carrying every other flag.
 */
export function readTeamToDraft(read: ReadTeamView, regulation: Regulation): TeamDraft {
  const blank = newTeamDraft(regulation)
  return {
    ...blank,
    // A Team read with no name keeps the blank one's random name.
    name: read.name.trim() ? read.name : blank.name,
    replicaTeamId: read.replicaTeamId,
    pokemon: read.pokemon.map((build, index) => ({
      ...buildToDraft(build),
      // A species the reader couldn't match leaves the slot empty for the User to choose.
      species: build.species || null,
      readFlags: read.flags
        .filter(({ path }) => path[0] === 'pokemon' && path[1] === index)
        .map(({ message }) => message),
    })),
    readFlags: read.flags.filter(({ path }) => path[0] !== 'pokemon').map(({ message }) => message),
  }
}

/** What to send for the form as it stands. A missing species stays empty for the schema to report. */
export function draftToBody(draft: TeamDraft): TeamBody {
  return {
    ...pickTeamFields(draft),
    pokemon: draft.pokemon.map((build) => ({
      species: build.species ?? '',
      nickname: build.nickname.trim() || undefined,
      gender: build.gender || undefined,
      item: build.item ?? undefined,
      ability: build.ability ?? undefined,
      nature: build.nature || undefined,
      moves: build.moves.filter((move) => move !== null),
      statPoints: build.statPoints,
    })),
  }
}

/** What to have judged for the form as it stands. Every slot is sent, so paths match the slots. */
export function draftToLegalityCheck(draft: TeamDraft): LegalityCheck {
  return {
    regulation: draft.regulation,
    pokemon: draft.pokemon.map((build) => ({
      species: build.species,
      item: build.item ?? undefined,
      ability: build.ability ?? undefined,
      moves: build.moves.filter((move) => move !== null),
    })),
  }
}

/**
 * The form as it would be saved, or what stops it. A blank Regulation, before the device has ever
 * had the calendar, stops nothing: it stays blank here and isn't sent, for the API to fill in.
 */
export function parseDraft(draft: TeamDraft) {
  const { regulation, ...rest } = draftToBody(draft)
  const result = teamChangeSchema.safeParse({ ...rest, regulation: regulation || undefined })
  if (!result.success) return result
  const body: TeamBody = { ...result.data, regulation: result.data.regulation ?? '' }
  return { success: true as const, data: body, error: undefined }
}

/** The first problem with each field of the form, keyed like the API's: `pokemon.2.moves.1`. */
export function draftErrors(draft: TeamDraft): Record<string, string> {
  const result = parseDraft(draft)
  const fields: Record<string, string> = {}
  for (const issue of result.error?.issues ?? []) {
    fields[issue.path.map(String).join('.')] ??= issue.message
  }
  return fields
}

/** Where a move's picker lands among the moves sent: empty pickers aren't sent, so later moves shift up. */
export function sentMoveIndex(build: BuildDraft, picker: number): number {
  return build.moves.slice(0, picker).filter((move) => move !== null).length
}

/** The field a move's picker answers for. */
export function moveField(build: BuildDraft, buildIndex: number, picker: number): string {
  return `pokemon.${buildIndex}.moves.${sentMoveIndex(build, picker)}`
}
