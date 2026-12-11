// What `extract-showdown.ts` reads from Showdown's own `Dex`, and the shape it writes (ADR 41).
// No I/O here. Every field is checked as it is read, so a Showdown refactor that renames, drops
// or retypes one stops the extraction instead of shipping wrong data. Showdown's `Dex` does the
// mod layering and form learnsets; none of its rules are copied.
import type { StatId } from '../src/build.ts'
import type { ChampionsMod } from '../src/calendar.ts'
import type {
  Described,
  ExtractedAbility,
  ExtractedItem,
  ExtractedMove,
  ExtractedSet,
  ExtractedSpecies,
  ExtractedType,
  OutsideSpecies,
} from '../src/showdown-set.ts'

const STATS: readonly StatId[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
const CATEGORIES: readonly ExtractedMove['category'][] = ['Physical', 'Special', 'Status']
type Entry = object
type TextTable = Record<string, Partial<Described> | undefined>
type TextData = Record<'Moves' | 'Items' | 'Abilities', TextTable>

interface Table {
  all(): readonly Entry[]
  get(name: string): Entry | undefined
}

/** The parts of a Showdown `ModdedDex` read here. */
export interface ShowdownModDex {
  /** The mod it inherits from, `base` for Showdown's own data. */
  parentMod: string
  species: Table & {
    getFullLearnset(id: never): readonly { species: { id: string }; learnset: object }[]
  }
  moves: Table
  items: Table
  abilities: Table
  natures: Table
  types: Table
  loadTextData(): unknown
  loadAliases(): ReadonlyMap<string, string>
}

export interface ShowdownDex {
  dexes: Record<string, unknown>
  mod(id: string): unknown
}

const toId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')

type Check<T> = (value: unknown) => value is T

const isString = (value: unknown): value is string => typeof value === 'string' && value !== ''
const isNumber = (value: unknown): value is number => Number.isFinite(value)
const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isString)
const isStringOrStrings = (value: unknown): value is string | string[] =>
  isString(value) || isStrings(value)
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isStringRecord = (value: unknown): value is Record<string, string> =>
  isRecord(value) && Object.values(value).every(isString)
/** As `isStringRecord`, but a value may be blank. */
const isStringRecordWithBlanks = (value: unknown): value is Record<string, string> =>
  isRecord(value) && Object.values(value).every((text) => typeof text === 'string')
const isAccuracy = (value: unknown): value is number | true => value === true || isNumber(value)
const isCategory = (value: unknown): value is ExtractedMove['category'] =>
  CATEGORIES.includes(value as ExtractedMove['category'])
const isSecondaries = (value: unknown): value is { chance?: unknown }[] =>
  Array.isArray(value) &&
  value.every((s) => isRecord(s) && (s.chance === undefined || isNumber(s.chance)))
const isNumberRecord = (value: unknown): value is Record<string, number> =>
  isRecord(value) && Object.values(value).every(isNumber)
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean'

/** Reads one entry's fields, naming the mod, table and entry when one is wrong. */
function reader(where: string, entry: Entry) {
  const raw = (field: string): unknown => {
    // Showdown's classes declare every field, set or not, so a missing one has been renamed.
    if (!(field in entry)) throw new Error(`${where}: no field "${field}".`)
    return (entry as Record<string, unknown>)[field]
  }
  const required = <T>(field: string, check: Check<T>): T => {
    const value = raw(field)
    if (!check(value)) {
      throw new Error(`${where}: unexpected "${field}": ${JSON.stringify(value)}.`)
    }
    return value
  }
  /** Left out of the output when Showdown has nothing there. */
  const optional = <T>(field: string, check: Check<T>): T | undefined => {
    const value = raw(field)
    const empty =
      value === undefined ||
      value === null ||
      value === false ||
      value === '' ||
      (Array.isArray(value) && value.length === 0)
    return empty ? undefined : required(field, check)
  }
  return { required, optional }
}

/** An object without its undefined fields, so extracted and parsed data compare equal. */
function compact<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T
}

/**
 * A mod's texts. Showdown's own look-up skips a parent mod's text, so a mod that inherits from
 * another Champions mod takes that one's where Showdown answers with the base game's.
 */
function textsOf(Dex: ShowdownDex, mod: string) {
  const dexOf = (id: string) => Dex.mod(id) as ShowdownModDex
  const base = dexOf('base').loadTextData() as TextData
  return (table: keyof TextData, id: string, field: keyof Described): unknown => {
    const parentOf = (id: string) => reader(`mod ${id}`, dexOf(id)).required('parentMod', isString)
    for (let at = mod; at !== 'base'; at = parentOf(at)) {
      const own = (dexOf(at).loadTextData() as TextData)[table][id]?.[field]
      if (own !== base[table][id]?.[field]) return own
    }
    return base[table][id]?.[field]
  }
}

/** Everything Champions has in one of Showdown's mods. */
export function extractSet(Dex: ShowdownDex, mod: string): ExtractedSet {
  if (!Object.hasOwn(Dex.dexes, mod)) throw new Error(`Showdown has no mod "${mod}".`)
  const dex = Dex.mod(mod) as ShowdownModDex
  const text = textsOf(Dex, mod)

  /**
   * The abilities that are the only one of a species Champions has, filled once the species are
   * read. Champions has them, whatever Showdown marks: it marks Special Order, the Tatsugiri
   * Megas', "Future", and its validator never looks, as it judges a Mega by its base form.
   */
  const onlyAbilities = new Set<string>()

  /**
   * Whether Champions has an entry: it carries no non-standard mark ("Past", "Future", ...), and,
   * being a form that exists only in battle, neither does one it changes from. An ability in
   * `onlyAbilities` needs neither.
   */
  function inChampions(kind: string, entry: Entry): boolean {
    const read = reader(`${mod} ${kind} ${(entry as { id?: string }).id}`, entry)
    if (!read.required('exists', isBoolean)) return false
    if (kind === 'abilities' && onlyAbilities.has(read.required('id', isString))) return true
    if (read.optional('isNonstandard', isString)) return false
    if (kind !== 'species') return true
    const sources = [read.optional('battleOnly', isStringOrStrings) ?? []].flat()
    return (
      !sources.length ||
      sources.some((name) => {
        const source = dex.species.get(toId(name))
        if (!source) throw new Error(`${mod}: no species ${name}.`)
        return inChampions(kind, source)
      })
    )
  }

  /** Every entry of one kind Showdown has that Champions doesn't, each read by `build`. */
  function outsideTable<T>(
    kind: 'species' | 'moves' | 'items' | 'abilities',
    build: (read: ReturnType<typeof reader>) => T,
  ): Record<string, T> {
    const found: Record<string, T> = {}
    for (const entry of dex[kind].all()) {
      const read = reader(`${mod} ${kind} ${(entry as { id?: string }).id}`, entry)
      if (!read.required('exists', isBoolean) || inChampions(kind, entry)) continue
      // Entries can share an ID, as each type's Hidden Power does: the first is the plain one.
      found[read.required('id', isString)] ??= compact(build(read) as object) as T
    }
    return found
  }

  const named = (read: ReturnType<typeof reader>) => ({ name: read.required('name', isString) })

  /** What Champions has of one kind, each entry read by `build`. */
  function table<T>(
    kind: 'species' | 'moves' | 'items' | 'abilities' | 'natures' | 'types',
    build: (read: ReturnType<typeof reader>, id: string) => T,
  ): Record<string, T> {
    const entries = dex[kind].all().flatMap((entry) => {
      if (!inChampions(kind, entry)) return []
      const read = reader(`${mod} ${kind} ${(entry as { id?: string }).id}`, entry)
      const id = read.required('id', isString)
      return [[id, compact(build(read, id) as object) as T] as const]
    })
    if (!entries.length) throw new Error(`${mod}: no ${kind}.`)
    return Object.fromEntries(entries)
  }

  function described(kind: keyof TextData, id: string): Described {
    const read = reader(`${mod} ${kind} text ${id}`, {
      desc: text(kind, id, 'desc'),
      shortDesc: text(kind, id, 'shortDesc'),
    })
    return {
      desc: read.required('desc', isString),
      shortDesc: read.required('shortDesc', isString),
    }
  }

  const found = table('species', (read, id): Omit<ExtractedSpecies, 'learnsetId'> => {
    const baseStats = reader(`${mod} species ${id} baseStats`, read.required('baseStats', isRecord))
    return {
      name: read.required('name', isString),
      num: read.required('num', isNumber),
      tags: read.optional('tags', isStrings),
      baseSpecies: read.required('baseSpecies', isString),
      otherFormes: read.optional('otherFormes', isStrings),
      cosmeticFormes: read.optional('cosmeticFormes', isStrings),
      battleOnly: read.optional('battleOnly', isStringOrStrings),
      changesFrom: read.optional('changesFrom', isString),
      requiredItem: read.optional('requiredItem', isString),
      abilities: read.required('abilities', isStringRecord),
      baseStats: Object.fromEntries(
        STATS.map((stat) => [stat, baseStats.required(stat, isNumber)]),
      ) as ExtractedSpecies['baseStats'],
      types: read.required('types', isStrings),
      weightkg: read.required('weightkg', isNumber),
    }
  })

  const learnsets: ExtractedSet['learnsets'] = {}
  const species: ExtractedSet['species'] = {}
  for (const [id, entry] of Object.entries(found)) {
    const [first] = dex.species.getFullLearnset(id as never)
    if (!first) throw new Error(`${mod} species ${id}: no learnset.`)
    const read = reader(`${mod} learnset of ${id}`, first)
    const owner = reader(`${mod} learnset of ${id}, species`, read.required('species', isRecord))
    const ownerId = owner.required('id', isString)
    // Showdown answers for a species Champions lacks with the base game's learnset.
    if (!Object.hasOwn(found, ownerId)) {
      throw new Error(`${mod} species ${id}: no learnset but ${ownerId}'s, which Champions lacks.`)
    }
    learnsets[ownerId] ??= Object.keys(read.required('learnset', isRecord))
    species[id] = { ...entry, learnsetId: ownerId }
  }

  for (const { abilities } of Object.values(species)) {
    const [only, ...others] = Object.values(abilities)
    if (only && !others.length) onlyAbilities.add(toId(only))
  }

  const outside: ExtractedSet['outside'] = {
    species: outsideTable('species', (read): OutsideSpecies => ({
      name: read.required('name', isString),
      num: read.required('num', isNumber),
      tags: read.optional('tags', isStrings),
      baseSpecies: read.required('baseSpecies', isString),
      otherFormes: read.optional('otherFormes', isStrings),
      cosmeticFormes: read.optional('cosmeticFormes', isStrings),
      battleOnly: read.optional('battleOnly', isStringOrStrings),
      // MissingNo.'s one ability is blank.
      abilities: read.required('abilities', isStringRecordWithBlanks),
    })),
    moves: outsideTable('moves', named),
    items: outsideTable('items', named),
    abilities: outsideTable('abilities', named),
  }
  // A form Champions has needs its base species' list of forms, whether Champions has that or not.
  for (const { baseSpecies } of Object.values(species)) {
    const id = toId(baseSpecies)
    if (!Object.hasOwn(species, id) && !Object.hasOwn(outside.species, id)) {
      throw new Error(`${mod}: no species ${id}.`)
    }
  }

  const moves = table('moves', (read, id): ExtractedMove => {
    const flags = read.required('flags', isRecord)
    return {
      name: read.required('name', isString),
      type: read.required('type', isString),
      category: read.required('category', isCategory),
      basePower: read.required('basePower', isNumber),
      accuracy: read.required('accuracy', isAccuracy),
      pp: read.required('pp', isNumber),
      noPPBoosts: read.optional('noPPBoosts', isBoolean) ? true : undefined,
      priority: read.required('priority', isNumber),
      target: read.required('target', isString),
      contact: flags.contact ? true : undefined,
      secondaries: read
        .optional('secondaries', isSecondaries)
        ?.map(({ chance }) => compact({ chance: chance as number | undefined })),
      ...described('Moves', id),
    }
  })

  // Keys of an effect or a flag can't be checked one entry at a time, as most moves lack them, so a
  // mod where no move has one means Showdown renamed it.
  const all = Object.values(moves)
  if (!all.some((move) => move.contact))
    throw new Error(`${mod}: no longer has a move that makes contact.`)
  if (!all.some((move) => move.secondaries?.some((effect) => effect.chance !== undefined))) {
    throw new Error(`${mod}: no longer has a secondary effect with a chance.`)
  }

  const set = {
    species,
    outside,
    moves,
    items: table('items', (read, id): ExtractedItem => ({
      name: read.required('name', isString),
      megaStone: read.optional('megaStone', isStringRecord),
      ...described('Items', id),
    })),
    abilities: table('abilities', (read, id): ExtractedAbility => ({
      name: read.required('name', isString),
      ...described('Abilities', id),
    })),
    natures: table('natures', (read) => ({ name: read.required('name', isString) })),
    types: table('types', (read): ExtractedType => ({
      name: read.required('name', isString),
      damageTaken: read.required('damageTaken', isNumberRecord),
    })),
    learnsets,
  }

  // Those for what Champions lacks too: such a name must not be read as something else, as
  // `coba` (Cobalion) would be as Coba Berry.
  const ids = new Set(
    [set.species, set.moves, set.items, set.abilities, set.natures]
      .concat(Object.values(outside))
      .flatMap(Object.keys),
  )
  const aliases = Object.fromEntries([...dex.loadAliases()].filter(([, target]) => ids.has(target)))
  if (!Object.keys(aliases).length) throw new Error(`${mod}: no aliases.`)
  return { ...set, aliases }
}

/**
 * Champions mods that hold a format's rules, not a Regulation's: `championsmixandmega` is the Mix
 * and Mega format. MyVGC has no Regulation for them, so they are neither listed nor extracted.
 */
const FORMAT_MODS: ReadonlySet<string> = new Set(['championsmixandmega'])

/** Every Champions mod Showdown has, so a new one is noticed before MyVGC extracts it. */
export function championsMods(Dex: ShowdownDex): string[] {
  const mods = Object.keys(Dex.dexes)
    .filter((mod) => mod.startsWith('champions') && !FORMAT_MODS.has(mod))
    .sort()
  if (!mods.length) throw new Error('Showdown has no Champions mod.')
  return mods
}

const FULL_HASH = /^[0-9a-f]{40}$/

/** A mod held at a commit of its own (ADR 41). */
export interface FrozenMod {
  commit: string
  /** Showdown's mod that held the Regulation at that commit. */
  showdownMod: string
}

export const FROZEN_MODS: Readonly<Partial<Record<ChampionsMod, FrozenMod>>> = {
  // M-C, which Showdown gave no mod of its own: `champions` at the commit @pkmn 0.11.0 imported.
  // Once Showdown has a mod for M-C, remove this entry so M-C follows it.
  championsregmc: { commit: 'a78551b070769eb22e5261bb220d21153bf5788c', showdownMod: 'champions' },
}

/**
 * The Showdown commit the data is pinned at: the one every mod that isn't frozen came from, given
 * `recorded`, the commits in `data/showdown/commits.json`.
 */
export function pinnedCommit(recorded: Readonly<Record<string, string>>): string {
  const pinned = Object.entries(recorded).find(([mod]) => !Object.hasOwn(FROZEN_MODS, mod))?.[1]
  if (!pinned || !FULL_HASH.test(pinned)) {
    throw new Error('Every recorded mod is frozen or has no commit, so there is no pin.')
  }
  return pinned
}

/**
 * The commit's time as an ISO timestamp in UTC, such as `2026-12-10T09:05:06Z`, from the Unix
 * seconds `git show --format=%ct` prints. Written to `commit-dates.json` for the Admin page.
 */
export function commitDate(unixSeconds: string): string {
  const seconds = Number(unixSeconds.trim())
  if (!Number.isInteger(seconds) || seconds <= 0) {
    throw new Error(`"${unixSeconds.trim()}" is not a commit time in Unix seconds.`)
  }
  return new Date(seconds * 1000).toISOString().replace('.000Z', 'Z')
}

/** One mod to extract: the name MyVGC gives it, and the Showdown mod its data is read from. */
export interface PlannedMod {
  mod: string
  showdownMod: string
}

/**
 * Which mods to extract from which commit, for a bump to `commit`. A frozen mod follows its own
 * commit and is never regenerated: it is extracted only while `recorded`, the commits the
 * committed data came from, lacks it. `commit` is always in the plan, for Showdown's licence.
 */
export function planExtraction(
  mods: readonly string[],
  commit: string,
  frozen: Readonly<Record<string, FrozenMod | undefined>>,
  recorded: Readonly<Record<string, string>>,
): Map<string, PlannedMod[]> {
  if (!FULL_HASH.test(commit)) throw new Error(`"${commit}" is not a full commit hash.`)
  const plan = new Map<string, PlannedMod[]>([[commit, []]])
  for (const mod of mods) {
    const pinned = frozen[mod]
    if (pinned && recorded[mod] === pinned.commit) continue
    const from = pinned?.commit ?? commit
    plan.set(from, [...(plan.get(from) ?? []), { mod, showdownMod: pinned?.showdownMod ?? mod }])
  }
  return plan
}
