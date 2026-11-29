import uFuzzy from '@leeoniya/ufuzzy'
import type { OpponentTeamSpecies } from './opponent'

// Searching the Tournaments, Teams and Opponents lists in the browser (DEV-82). Kept apart from
// `./schema` so the web app can import it as `@myvgc/core/search` without Showdown's data.

// One error per word: a swapped, wrong, missing or extra letter, so "Jhon" finds "John".
const fuzzy = new uFuzzy({ intraMode: 1 })

// "Éric" and "eric" are the same to a search.
const fold = (text: string) => uFuzzy.latinize(text.trim().toLowerCase())

// 0: a field is the query; 1: a field starts with it; 2: a word in a field does; 3: fuzzy.
function tierOf(fields: string[], query: string) {
  if (fields.some((field) => field === query)) return 0
  if (fields.some((field) => field.startsWith(query))) return 1
  if (fields.some((field) => field.split(/\s+/).some((word) => word.startsWith(query)))) return 2
  return 3
}

/**
 * The items matching `query` in any of their fields, best match first. Within a tier, uFuzzy's
 * ranking decides. An empty query returns every item in its usual order.
 */
function search<T>(items: readonly T[], query: string, fieldsOf: (item: T) => string[]): T[] {
  const needle = fold(query)
  if (!needle) return [...items]
  const fields = items.map((item) => fieldsOf(item).filter(Boolean).map(fold))
  const haystack = fields.map((f) => f.join(' · '))
  // Up to three words may come in any order ("zheng aaron"); a longer query keeps its order and
  // comes back unranked. Every match is ranked, however many there are.
  const [idxs, info, order] = fuzzy.search(haystack, needle, 3, Infinity)
  const ranked = info && order ? order.map((i) => info.idx[i]!) : (idxs ?? [])
  return ranked
    .map((i, rank) => ({ i, rank, tier: tierOf(fields[i]!, needle) }))
    .sort((a, b) => a.tier - b.tier || a.rank - b.rank)
    .map(({ i }) => items[i]!)
}

/** Each species' or form's family, as the Pokédex on the device has it. */
export type SpeciesFamilies = Record<string, { baseSpecies: string; forms: string[] }>

/**
 * The species a Search by Pokémon finds for the picked ones: a base species finds itself, its
 * forms and its Megas (Rotom finds Rotom-Wash); a form finds only itself. Until the Pokédex is
 * on the device, each pick finds only itself. No picks find everything.
 */
export function speciesFound(
  picks: readonly string[],
  families: SpeciesFamilies | undefined,
): ReadonlySet<string> {
  return new Set(
    picks.flatMap((pick) => {
      const family = families?.[pick]
      return family?.baseSpecies === pick ? family.forms : [pick]
    }),
  )
}

/** Whether a row with these species is kept: any picked one does, and no picks keep every row. */
const hasAny = (found: ReadonlySet<string>, species: Iterable<string>) => {
  if (found.size === 0) return true
  for (const s of species) if (found.has(s)) return true
  return false
}

type WithSpecies = { pokemon: readonly { species: string }[] }
const speciesOf = (teams: readonly (WithSpecies | null | undefined)[]) =>
  teams.flatMap((team) => team?.pokemon.map((p) => p.species) ?? [])

const NONE: ReadonlySet<string> = new Set()

/**
 * Tournaments matching `query` by name, Organizer or location, that have any of the `found`
 * species in the User's Team snapshot or an Opponent's Team there.
 */
export function searchTournaments<
  T extends {
    name: string
    organizer: string | null
    location: string | null
    team?: WithSpecies | null
    opponentTeams?: readonly WithSpecies[]
  },
>(tournaments: readonly T[], query: string, found = NONE): T[] {
  return search(
    tournaments.filter((t) => hasAny(found, speciesOf([t.team, ...(t.opponentTeams ?? [])]))),
    query,
    (t) => [t.name, t.organizer ?? '', t.location ?? ''],
  )
}

/**
 * Teams matching `query` by name or by the species of a Pokémon build, that have any of the
 * `found` species in a Pokémon build.
 */
export function searchTeams<
  T extends { name: string; pokemon: readonly { species: string; names: { species: string } }[] },
>(teams: readonly T[], query: string, found = NONE): T[] {
  return search(
    teams.filter((team) => hasAny(found, speciesOf([team]))),
    query,
    (team) => [team.name, ...team.pokemon.map((p) => p.names.species)],
  )
}

/**
 * Opponents matching `query` by display name or Alias, who brought any of the `found` species in
 * one of their Opponent's Teams.
 */
export function searchOpponents<
  T extends {
    displayName: string
    aliases: string[]
    opponentTeamSpecies?: readonly Pick<OpponentTeamSpecies, 'species'>[]
  },
>(opponents: readonly T[], query: string, found = NONE): T[] {
  return search(
    opponents.filter((o) =>
      // A list kept on the device before Opponents carried species has none.
      hasAny(found, o.opponentTeamSpecies?.flatMap((t) => t.species) ?? []),
    ),
    query,
    (o) => [o.displayName, ...o.aliases],
  )
}
