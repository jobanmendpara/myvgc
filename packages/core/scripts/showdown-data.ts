// What `extract-showdown.ts` reads from Showdown's own `Dex`, and the shape it writes (ADR 41).
// No I/O here. Every field is checked as it is read, so a Showdown refactor that renames, drops
// or retypes one stops the extraction instead of shipping wrong data. Showdown's `Dex` does the
// mod layering and form learnsets; none of its rules are copied.

export interface Described {
  desc: string
  shortDesc: string
}

export interface ExtractedSpecies {
  name: string
  num: number
  tags?: string[]
  baseSpecies: string
  otherFormes?: string[]
  cosmeticFormes?: string[]
  battleOnly?: string | string[]
  changesFrom?: string
  requiredItem?: string
  abilities: Record<string, string>
  baseStats: Record<(typeof STATS)[number], number>
  types: string[]
  weightkg: number
  /** The key in `learnsets` of what it learns: its own, or that of the form it comes from. */
  learnsetId: string
}

export interface ExtractedMove extends Described {
  name: string
  type: string
  category: (typeof CATEGORIES)[number]
  basePower: number
  accuracy: number | true
  /** Stored PP as Showdown's `Dex` gives it, which Champions caps at 20. */
  pp: number
  noPPBoosts?: true
  priority: number
  target: string
  contact?: true
  /** Each secondary effect, with its chance if it has one. */
  secondaries?: { chance?: number }[]
}

export interface ExtractedItem extends Described {
  name: string
  /** Species name → the Mega it turns that species into. */
  megaStone?: Record<string, string>
}

export interface ExtractedAbility extends Described {
  name: string
}

/** One mod's data, keyed by Showdown ID, holding only what Champions has. */
export interface ExtractedSet {
  species: Record<string, ExtractedSpecies>
  /** Base species Champions doesn't have, of forms it does (Floette, of Floette-Eternal). */
  outsideBaseSpecies: Record<string, { name: string; num: number; otherFormes?: string[] }>
  moves: Record<string, ExtractedMove>
  items: Record<string, ExtractedItem>
  abilities: Record<string, ExtractedAbility>
  natures: Record<string, { name: string }>
  /** Move IDs, including any the species learns that this mod doesn't have. */
  learnsets: Record<string, string[]>
  /** Showdown's aliases for the entries above: alias → ID. */
  aliases: Record<string, string>
}

const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const
const CATEGORIES = ['Physical', 'Special', 'Status'] as const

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
const isAccuracy = (value: unknown): value is number | true => value === true || isNumber(value)
const isCategory = (value: unknown): value is ExtractedMove['category'] =>
  CATEGORIES.includes(value as ExtractedMove['category'])
const isSecondaries = (value: unknown): value is { chance?: unknown }[] =>
  Array.isArray(value) &&
  value.every((s) => isRecord(s) && (s.chance === undefined || isNumber(s.chance)))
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
   * Whether Champions has an entry: it carries no non-standard mark ("Past", "Future", ...), and,
   * being a form that exists only in battle, neither does one it changes from.
   */
  function inChampions(kind: string, entry: Entry): boolean {
    const read = reader(`${mod} ${kind} ${(entry as { id?: string }).id}`, entry)
    if (!read.required('exists', isBoolean) || read.optional('isNonstandard', isString)) {
      return false
    }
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

  /** What Champions has of one kind, each entry read by `build`. */
  function table<T>(
    kind: 'species' | 'moves' | 'items' | 'abilities' | 'natures',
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

  const outsideBaseSpecies: ExtractedSet['outsideBaseSpecies'] = {}
  for (const { baseSpecies } of Object.values(species)) {
    const id = toId(baseSpecies)
    if (Object.hasOwn(species, id)) continue
    const entry = dex.species.get(id)
    if (!entry) throw new Error(`${mod}: no species ${id}.`)
    const read = reader(`${mod} species ${id}`, entry)
    if (!read.required('exists', isBoolean)) throw new Error(`${mod}: no species ${id}.`)
    outsideBaseSpecies[id] = compact({
      name: read.required('name', isString),
      num: read.required('num', isNumber),
      otherFormes: read.optional('otherFormes', isStrings),
    })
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
    outsideBaseSpecies,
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
    learnsets,
  }

  const ids = new Set(
    [set.species, set.moves, set.items, set.abilities, set.natures].flatMap(Object.keys),
  )
  const aliases = Object.fromEntries([...dex.loadAliases()].filter(([, target]) => ids.has(target)))
  if (!Object.keys(aliases).length) throw new Error(`${mod}: no aliases.`)
  return { ...set, aliases }
}

const FULL_HASH = /^[0-9a-f]{40}$/

/**
 * Which mods to extract from which commit, for a bump to `commit`. A frozen mod follows its own
 * commit and is never regenerated: it is extracted only while `recorded`, the commits the
 * committed data came from, lacks it. `commit` is always in the plan, for Showdown's licence.
 */
export function planExtraction(
  mods: readonly string[],
  commit: string,
  frozen: Readonly<Record<string, string>>,
  recorded: Readonly<Record<string, string>>,
): Map<string, string[]> {
  if (!FULL_HASH.test(commit)) throw new Error(`"${commit}" is not a full commit hash.`)
  const plan = new Map<string, string[]>([[commit, []]])
  for (const mod of mods) {
    const pinned = frozen[mod]
    if (pinned && recorded[mod] === pinned) continue
    const from = pinned ?? commit
    plan.set(from, [...(plan.get(from) ?? []), mod])
  }
  return plan
}
