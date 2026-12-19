import { type PokemonBuild, STAT_IDS } from './build'
import { championsNames } from './champions'
import { type BaseStats, statValues } from './stat-values'

/** Where base stats come from: the Champions data, unless a test supplies its own. */
export type BaseStatsOf = (species: string) => BaseStats | undefined

const championsBaseStats: BaseStatsOf = (species) => championsNames().baseStats[species]

/**
 * What makes a Pokémon build count as the same when a Teamsheet is read back (ADR 49): species or
 * form, ability, held item, moves (as a set), Stat Alignment and the stat values the Stat Points
 * give. Nickname and gender are left out, since a Teamsheet doesn't carry them. Two Stat Points
 * values that give one stat value make the same Pokémon, so values are compared, not points.
 */
function identity(build: PokemonBuild, baseStatsOf: BaseStatsOf): string {
  const baseStats = baseStatsOf(build.species)
  // A species with no base stats can't have values worked out, so its Stat Points stand in.
  const stats = baseStats ? statValues(baseStats, build.statPoints, build.nature) : build.statPoints
  return JSON.stringify([
    build.species,
    build.ability ?? '',
    build.item ?? '',
    [...build.moves].sort(),
    build.nature ?? '',
    STAT_IDS.map((stat) => stats[stat]),
  ])
}

/**
 * Whether two lists of Pokémon builds are the same Team (ADR 49): the same builds in any order,
 * ignoring the Team name, the Replica Team ID, nicknames and genders. Flags are not an input here:
 * the route never answers "the same" for a read that carries any (ADR 49).
 * Builds are compared by effective stat value (see `identity`). `baseStatsOf` is the seam for base
 * stats; tests pass their own.
 */
export function sameBuilds(
  a: readonly PokemonBuild[],
  b: readonly PokemonBuild[],
  baseStatsOf: BaseStatsOf = championsBaseStats,
): boolean {
  if (a.length !== b.length) return false
  const sorted = (builds: readonly PokemonBuild[]) =>
    builds.map((build) => identity(build, baseStatsOf)).sort()
  const [left, right] = [sorted(a), sorted(b)]
  return left.every((key, index) => key === right[index])
}
