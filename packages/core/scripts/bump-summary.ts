// The title and description of a Data bump's pull request (DEV-481): which Showdown commits it
// spans, and the species, moves, items and abilities it adds, changes or removes in each mod.
// No I/O here; `describe-bump.ts` reads the data.
import { isDeepStrictEqual } from 'node:util'
import { pinnedCommit } from '../src/showdown-commits.ts'
import type { ExtractedSet } from '../src/showdown-set.ts'

const COMPARE = 'https://github.com/smogon/pokemon-showdown/compare'
/** The most names listed on one line: a new Regulation changes hundreds, and GitHub limits length. */
const LISTED = 40

/** What `data/showdown/` holds. */
export interface DataFiles {
  /** Mod → the Showdown commit its data came from. */
  commits: Record<string, string>
  /** Every Champions mod Showdown has. */
  mods: string[]
  /** Mod → its data. */
  sets: Record<string, ExtractedSet>
}

const TABLES = [
  ['species', 'Species'],
  ['moves', 'Moves'],
  ['items', 'Items'],
  ['abilities', 'Abilities'],
] as const

type Table = (typeof TABLES)[number][0]
type Entries = Record<string, { name: string }>

/** The names of the fields that differ between an entry before and after. */
function changedFields(before: ExtractedSet, after: ExtractedSet, table: Table, id: string) {
  const old = before[table][id] as unknown as Record<string, unknown>
  const next = after[table][id] as unknown as Record<string, unknown>
  const fields = Object.keys({ ...old, ...next }).filter(
    (field) => field !== 'learnsetId' && !isDeepStrictEqual(old[field], next[field]),
  )
  if (table === 'species') {
    const learns = (set: ExtractedSet) =>
      [...(set.learnsets[set.species[id]!.learnsetId] ?? [])].sort()
    if (!isDeepStrictEqual(learns(before), learns(after))) fields.push('learnset')
  }
  return fields
}

function listLine(what: string, names: string[]): string[] {
  if (!names.length) return []
  const more = names.length - LISTED
  const listed = names.slice(0, LISTED).join(', ')
  return [`- ${what} (${names.length}): ${listed}${more > 0 ? `, and ${more} more` : ''}`]
}

/** One mod's section, or nothing when its data didn't change. */
function modSection(mod: string, before: ExtractedSet | undefined, after: ExtractedSet) {
  if (isDeepStrictEqual(before, after)) return []
  const empty: ExtractedSet = {
    ...after,
    species: {},
    moves: {},
    items: {},
    abilities: {},
    learnsets: {},
  }
  const old = before ?? empty
  const lines = TABLES.flatMap(([table, title]) => {
    const was: Entries = old[table]
    const now: Entries = after[table]
    const added = Object.keys(now).filter((id) => !Object.hasOwn(was, id))
    const removed = Object.keys(was).filter((id) => !Object.hasOwn(now, id))
    const changed = Object.keys(now).flatMap((id) => {
      if (!Object.hasOwn(was, id)) return []
      const fields = changedFields(old, after, table, id)
      return fields.length ? [`${now[id]!.name} (${fields.join(', ')})`] : []
    })
    return [
      ...listLine(
        `${title} added`,
        added.map((id) => now[id]!.name),
      ),
      ...listLine(`${title} changed`, changed),
      ...listLine(
        `${title} removed`,
        removed.map((id) => was[id]!.name),
      ),
    ]
  })
  if (!lines.length) lines.push('- No species, moves, items or abilities changed.')
  const otherChanges = (['outside', 'natures', 'types', 'aliases'] as const).filter(
    (key) => !isDeepStrictEqual(old[key], after[key]),
  )
  if (before && otherChanges.length) lines.push(`- Also changed: ${otherChanges.join(', ')}`)
  return [`### ${mod}`, '', ...lines, '']
}

export function describeBump(before: DataFiles, after: DataFiles) {
  const from = pinnedCommit(before.commits)
  const to = pinnedCommit(after.commits)
  const short = (commit: string) => commit.slice(0, 8)
  const newMods = after.mods.filter((mod) => !before.mods.includes(mod))
  const body = [
    `Showdown [\`${short(from)}...${short(to)}\`](${COMPARE}/${from}...${to}): the data as of its settled commit \`${short(to)}\` (ADR 41).`,
    '',
    ...newMods.flatMap((mod) => [
      `**New Champions mod on Showdown: \`${mod}\`.** A person maps it: \`docs/wiki/adding-a-regulation.md\`.`,
      '',
    ]),
    ...Object.keys(after.sets)
      .sort()
      .flatMap((mod) => modSection(mod, before.sets[mod], after.sets[mod]!)),
    'Opened by the "Data bump" workflow. It merges by itself once the required checks pass, which releases the next patch version (ADR 34). When a check fails, see `docs/wiki/patch-day.md`.',
    '',
  ].join('\n')
  return { title: `Data bump: Showdown ${short(to)}`, body }
}
