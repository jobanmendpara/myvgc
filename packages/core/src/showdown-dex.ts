// Look-ups over the extracted Showdown data (ADR 41), answering as Showdown's own `Dex` does: by
// name or ID, following aliases and the ways it writes a form (`Alolan Raichu`), and answering for
// any name, with `exists` false when it knows nothing about it. Nothing here adds data: every
// field comes from the sets it is given.
import type {
  ExtractedAbility,
  ExtractedItem,
  ExtractedMove,
  ExtractedSet,
  ExtractedSpecies,
  ExtractedType,
} from './showdown-set'

export interface DexEntry {
  id: string
  name: string
  /** Whether the data knows the name at all, in Champions or not. */
  exists: boolean
  /** Set on an entry the mod doesn't have, as Showdown marks it. */
  isNonstandard: string | null
}

export type DexSpecies = DexEntry &
  Omit<ExtractedSpecies, 'name' | 'learnsetId' | 'tags'> & {
    tags: string[]
    /** The moves it can learn, one object for all that share them; undefined if the data has none. */
    learnset?: ReadonlySet<string>
  }
export type DexMove = DexEntry & Omit<ExtractedMove, 'name'>
export type DexItem = DexEntry & Omit<ExtractedItem, 'name'>
export type DexAbility = DexEntry & Omit<ExtractedAbility, 'name'>
export type DexType = DexEntry & Omit<ExtractedType, 'name'>

export interface DexTable<Entry extends DexEntry> {
  get(name: string): Entry
  /** What the mod has, in the data's order. Cosmetic forms are left out. */
  all(): readonly Entry[]
}

export interface ModDex {
  species: DexTable<DexSpecies>
  moves: DexTable<DexMove>
  items: DexTable<DexItem>
  abilities: DexTable<DexAbility>
  natures: DexTable<DexEntry>
  types: DexTable<DexType>
}

const NOT_IN_MOD = 'Unavailable'

/** A name as a Showdown ID: `Rotom-Wash`, `rotom wash` and `rotomwash` are the same. */
const toId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')

const own = <T>(record: Record<string, T>, id: string): T | undefined =>
  Object.hasOwn(record, id) ? record[id] : undefined

/** One kind of entry in one set. */
interface Source<Entry extends DexEntry> {
  /** What the mod has. */
  inMod: Map<string, Entry>
  /** The IDs of what Showdown knows and the mod lacks. */
  outside: readonly string[]
  /** The entry for one of those. */
  outsideEntry(id: string): Entry | undefined
}

function source<Raw, Out, Entry extends DexEntry>(
  has: Record<string, Raw>,
  outside: Record<string, Out>,
  build: (id: string, raw: Raw) => Entry,
  stub: (id: string, raw: Out) => Entry,
): Source<Entry> {
  return {
    inMod: new Map(Object.entries(has).map(([id, raw]) => [id, build(id, raw)])),
    outside: Object.keys(outside),
    outsideEntry: (id) => {
      const raw = own(outside, id)
      return raw === undefined ? undefined : stub(id, raw)
    },
  }
}

const present = (id: string) => ({ id, exists: true, isNonstandard: null })
const absent = (id: string) => ({ id, exists: true, isNonstandard: NOT_IN_MOD })
const unknown = (id: string) => ({ id, name: id, exists: false, isNonstandard: null })

/** The ID a name means and, where it is no entry of its own, the entry it makes. */
type Resolve<Entry> = (
  name: string,
  find: (id: string) => Entry | undefined,
) => { id: string; entry?: Entry }

/**
 * A table over one set's entries. An entry the mod lacks but another mod has answers with that
 * mod's details, marked as not in this one, so an older Regulation can still judge it.
 */
function table<Entry extends DexEntry>(
  mine: Source<Entry>,
  others: readonly Source<Entry>[],
  resolve: Resolve<Entry>,
  blank: (id: string) => Entry,
): DexTable<Entry> {
  const elsewhere = (id: string) => {
    const found = others.map((other) => other.inMod.get(id)).find((entry) => entry)
    return found && { ...found, isNonstandard: NOT_IN_MOD }
  }
  const find = (id: string) => mine.inMod.get(id) ?? elsewhere(id) ?? mine.outsideEntry(id)
  const list = [...mine.inMod.values()]
  return {
    get(name) {
      const { id, entry } = resolve(name, find)
      return entry ?? find(id) ?? blank(id)
    },
    all: () => list,
  }
}

/** The ID a name means, following an alias. */
function aliasOf(aliases: Record<string, string>, name: string): string {
  const id = toId(name)
  return own(aliases, id) ?? id
}

// The prefixes and suffixes Showdown reads as a form: `Alolan Raichu`, `Raichu-A`, `Mega Absol`.
const FORM_AFFIXES = {
  alola: ['a', 'alola', 'alolan'],
  galar: ['g', 'galar', 'galarian'],
  hisui: ['h', 'hisui', 'hisuian'],
  paldea: ['p', 'paldea', 'paldean'],
  mega: ['m', 'mega'],
  primal: ['p', 'primal'],
}

/** The ID of the form a name such as `Alolan Raichu` means, if the data knows one. */
function formId(
  id: string,
  aliases: Record<string, string>,
  knows: (id: string) => boolean,
): string | undefined {
  for (const [form, affixes] of Object.entries(FORM_AFFIXES)) {
    let species = ''
    for (const affix of affixes) {
      if (id.startsWith(affix)) species = id.slice(affix.length)
      else if (id.endsWith(affix)) species = id.slice(0, -affix.length)
    }
    const found = (own(aliases, species) ?? species) + form
    if (knows(found)) return found
  }
  return undefined
}

/** A species' fields that only what Champions has comes with. */
const noDetails = {
  baseStats: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  types: [],
  weightkg: 0,
}

function speciesSource(set: ExtractedSet): Source<DexSpecies> {
  const learnsets = new Map(
    Object.entries(set.learnsets).map(([id, moves]) => [id, new Set(moves)]),
  )
  return source(
    set.species,
    set.outside.species,
    (id, { learnsetId, tags = [], ...species }): DexSpecies => ({
      ...species,
      ...present(id),
      tags,
      learnset: learnsets.get(learnsetId),
    }),
    (id, { tags = [], ...species }) => ({ ...noDetails, ...species, ...absent(id), tags }),
  )
}

const unknownSpecies = (id: string): DexSpecies => ({
  ...noDetails,
  ...unknown(id),
  num: 0,
  baseSpecies: id,
  tags: [],
  abilities: {},
})

function speciesTable(
  set: ExtractedSet,
  mine: Source<DexSpecies>,
  others: readonly Source<DexSpecies>[],
): DexTable<DexSpecies> {
  // A cosmetic form, such as a Vivillon pattern, is its species under its own name.
  const cosmetics = new Map<string, { of: string; name: string }>()
  const owners = [
    ...mine.outside.map((id) => mine.outsideEntry(id)!),
    ...mine.inMod.values(),
  ].concat(others.flatMap((other) => [...other.inMod.values()]))
  for (const species of owners) {
    for (const name of species.cosmeticFormes ?? []) {
      cosmetics.set(toId(name), { of: species.id, name })
    }
  }
  const made = new Map<string, DexSpecies>()
  function cosmetic(id: string, find: (id: string) => DexSpecies | undefined) {
    const form = cosmetics.get(id)
    if (!form) return undefined
    const species = find(form.of)!
    const entry = made.get(id) ?? {
      ...species,
      id,
      name: form.name,
      baseSpecies: species.name,
      otherFormes: undefined,
      cosmeticFormes: undefined,
    }
    made.set(id, entry)
    return entry
  }
  const resolve: Resolve<DexSpecies> = (name, find) => {
    const id = toId(name)
    const form = cosmetic(id, find)
    if (form) return { id, entry: form }
    const alias = own(set.aliases, id)
    if (alias) return { id: alias }
    if (!id || find(id)) return { id }
    return { id: formId(id, set.aliases, (form) => find(form) !== undefined) ?? id }
  }
  return table(mine, others, resolve, unknownSpecies)
}

const noText = { desc: '', shortDesc: '' }

/** A move's fields when the data has only its name, or not even that. */
const noMove: Omit<ExtractedMove, 'name'> = {
  ...noText,
  type: '',
  category: 'Status',
  basePower: 0,
  accuracy: true,
  pp: 0,
  priority: 0,
  target: '',
}

/** A move, item, ability or Stat Alignment's source: `blank` fills in what has only a name. */
function namedSource<Raw extends { name: string }, Blank extends object>(
  has: Record<string, Raw>,
  outside: Record<string, { name: string }>,
  blank: Blank,
): Source<DexEntry & Omit<Raw, 'name'>> {
  type Entry = DexEntry & Omit<Raw, 'name'>
  return source(
    has,
    outside,
    (id, raw) => ({ ...raw, ...present(id) }) as Entry,
    (id, { name }) => ({ ...blank, name, ...absent(id) }) as unknown as Entry,
  )
}

function sourcesOf(set: ExtractedSet) {
  return {
    species: speciesSource(set),
    moves: namedSource<ExtractedMove, typeof noMove>(set.moves, set.outside.moves, noMove),
    items: namedSource<ExtractedItem, typeof noText>(set.items, set.outside.items, noText),
    abilities: namedSource<ExtractedAbility, typeof noText>(
      set.abilities,
      set.outside.abilities,
      noText,
    ),
    natures: namedSource<{ name: string }, object>(set.natures, {}, {}),
    types: namedSource<ExtractedType, object>(set.types, {}, {}),
  }
}

type Sources = ReturnType<typeof sourcesOf>

function modDex(set: ExtractedSet, mine: Sources, others: readonly Sources[]): ModDex {
  const named = <Entry extends DexEntry>(
    pick: (sources: Sources) => Source<Entry>,
    blank: object,
    resolve: Resolve<Entry> = (name) => ({ id: aliasOf(set.aliases, name) }),
  ) => table(pick(mine), others.map(pick), resolve, (id) => ({ ...blank, ...unknown(id) }) as Entry)
  return {
    species: speciesTable(
      set,
      mine.species,
      others.map((other) => other.species),
    ),
    moves: named((sources) => sources.moves, noMove),
    // Showdown reads a berry's name without "Berry": `Sitrus`.
    items: named(
      (sources) => sources.items,
      noText,
      (name, find) => {
        const id = aliasOf(set.aliases, name)
        return { id: id && !find(id) && find(`${id}berry`) ? `${id}berry` : id }
      },
    ),
    abilities: named((sources) => sources.abilities, noText),
    natures: named((sources) => sources.natures, {}),
    types: named((sources) => sources.types, { damageTaken: {} }),
  }
}

/** The look-ups for each mod's set. */
export function modDexesOf<Mod extends string>(
  sets: Record<Mod, ExtractedSet>,
): Record<Mod, ModDex> {
  const mods = (Object.keys(sets) as Mod[]).map((mod) => ({
    mod,
    set: sets[mod],
    sources: sourcesOf(sets[mod]),
  }))
  return Object.fromEntries(
    mods.map((mine) => {
      const others = mods.filter((other) => other !== mine).map((other) => other.sources)
      return [mine.mod, modDex(mine.set, mine.sources, others)]
    }),
  ) as Record<Mod, ModDex>
}
