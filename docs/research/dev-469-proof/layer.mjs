// Throwaway proof for DEV-469: layer Showdown's data at a commit over @pkmn 0.11.0 through
// Dex.mod, with no hand-written entries, and compare what champions.ts's names list would see.
//
// Usage: node layer.mjs <repo-with-@pkmn> <showdown-data-dir|-> <mode>
//   mode: pkmn       @pkmn/dex + @pkmn/mods/champions as MyVGC uses them today
//         file       Showdown's data/mods/champions over @pkmn's base data (file overlay only)
//         layered    Showdown's base data/*.ts + text as a second layer, then its Champions mod
// Prints JSON: the names list's four tables, abilities by species, and a few Pokédex fields.
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const [repo, sdData, mode] = process.argv.slice(2)
const req = createRequire(path.join(repo, 'packages/core/package.json'))
const { Dex } = req('@pkmn/dex')
const pkmnChampions = req('@pkmn/mods/champions')

const load = async (rel) => import(pathToFileURL(path.join(sdData, rel)).href)

/** Showdown's Champions mod folder as ModData, with its `champions:` text merged in as pkmn/ps's import does. */
async function showdownChampions(parent) {
  const mod = {}
  for (const [file, key] of [
    ['abilities', 'Abilities'],
    ['items', 'Items'],
    ['moves', 'Moves'],
    ['formats-data', 'FormatsData'],
    ['learnsets', 'Learnsets'],
    ['conditions', 'Conditions'],
  ]) {
    mod[key] = structuredCloneSafe((await load(`mods/champions/${file}.ts`))[key])
  }
  for (const [file, key, textKey] of [
    ['abilities', 'Abilities', 'AbilitiesText'],
    ['items', 'Items', 'ItemsText'],
    ['moves', 'Moves', 'MovesText'],
  ]) {
    const text = (await load(`text/${file}.ts`))[textKey]
    for (const id in text) {
      const modText = text[id].champions
      if (!modText) continue
      mod[key][id] ??= { inherit: true }
      if (modText.desc) mod[key][id].desc = modText.desc
      if (modText.shortDesc) mod[key][id].shortDesc = modText.shortDesc
    }
  }
  // scripts.ts is battle code; only its `gen` matters to @pkmn/dex.
  mod.Scripts = parent ? { gen: 9, inherit: parent } : { gen: 9 }
  return mod
}

// Shallow copy of each entry, keeping functions (structuredClone would throw on them).
function structuredCloneSafe(table) {
  const out = {}
  for (const id in table) out[id] = table[id] === null ? null : { ...table[id] }
  return out
}

const TYPES = new Set(Dex.types.all().map((t) => t.name))

/** Showdown's base data as a mod over @pkmn's gen9 data: every entry replaced whole, text merged, removals as null. */
async function showdownBase() {
  const tables = {
    Abilities: (await load('abilities.ts')).Abilities,
    Items: (await load('items.ts')).Items,
    Moves: (await load('moves.ts')).Moves,
    Species: (await load('pokedex.ts')).Pokedex,
    FormatsData: (await load('formats-data.ts')).FormatsData,
    Conditions: (await load('conditions.ts')).Conditions,
    Natures: (await load('natures.ts')).Natures,
    Types: (await load('typechart.ts')).TypeChart,
  }
  for (const id in tables.Types) {
    for (const t in tables.Types[id].damageTaken) {
      if (!TYPES.has(t)) delete tables.Types[id].damageTaken[t]
    }
  }
  const mod = {}
  for (const key in tables) mod[key] = structuredCloneSafe(tables[key])
  for (const [file, key, textKey] of [
    ['abilities', 'Abilities', 'AbilitiesText'],
    ['items', 'Items', 'ItemsText'],
    ['moves', 'Moves', 'MovesText'],
  ]) {
    const text = (await load(`text/${file}.ts`))[textKey]
    for (const id in text) {
      if (!mod[key][id]) continue
      if (text[id].desc) mod[key][id].desc = text[id].desc
      if (text[id].shortDesc) mod[key][id].shortDesc = text[id].shortDesc
    }
  }
  const removed = {}
  for (const key in mod) {
    for (const id in Dex.data[key] ?? {}) {
      if (!(id in mod[key])) {
        mod[key][id] = null
        ;(removed[key] ??= []).push(id)
      }
    }
  }
  mod.Scripts = { gen: 9 }
  return { mod, removed }
}

let champions
let removed = {}
if (mode === 'pkmn') {
  champions = Dex.mod('champions', pkmnChampions)
} else if (mode === 'file') {
  champions = Dex.mod('champions', await showdownChampions())
} else if (mode === 'layered') {
  const base = await showdownBase()
  removed = base.removed
  Dex.mod('showdownbase', base.mod)
  champions = Dex.mod('champions', await showdownChampions('showdownbase'))
} else {
  throw new Error(`Unknown mode ${mode}`)
}

// REGMB=1: report the championsregmb view instead, inheriting from the `champions` built above
// (Dex.mod registers the first dex under an ID, and a child's `Scripts.inherit` looks it up there).
if (process.env.REGMB) {
  if (mode === 'pkmn') {
    champions = Dex.mod('championsregmb', req('@pkmn/mods/championsregmb'))
  } else {
    const regmb = {}
    for (const [file, key] of [
      ['abilities', 'Abilities'],
      ['items', 'Items'],
      ['moves', 'Moves'],
      ['formats-data', 'FormatsData'],
    ]) {
      try {
        regmb[key] = structuredCloneSafe((await load(`mods/championsregmb/${file}.ts`))[key])
      } catch {
        // Not every commit has every file.
      }
    }
    regmb.Scripts = { gen: 9, inherit: 'champions' }
    champions = Dex.mod('championsregmb', regmb)
  }
}

// champions.ts's inChampions, for one mod.
function inChampions(entry) {
  if (!entry.exists || entry.isNonstandard) return false
  if (entry.battleOnly) {
    return [entry.battleOnly].flat().some((name) => inChampions(champions.species.get(name)))
  }
  return true
}
const table = (all) =>
  Object.fromEntries(all.filter(inChampions).map((e) => [e.id, e.name]).sort())

const species = champions.species.all().filter(inChampions)
const out = {
  removed,
  species: table(champions.species.all()),
  moves: table(champions.moves.all()),
  items: table(champions.items.all()),
  abilities: table(champions.abilities.all()),
  abilitiesBySpecies: Object.fromEntries(
    species.map((s) => [
      s.id,
      Object.values(s.abilities)
        .map((a) => champions.abilities.get(a))
        .filter(inChampions)
        .map((a) => a.id),
    ]),
  ),
  baseStats: Object.fromEntries(species.map((s) => [s.id, s.baseStats])),
  moveNumbers: Object.fromEntries(
    champions.moves
      .all()
      .filter(inChampions)
      .map((m) => [m.id, [m.basePower, m.accuracy, m.pp, m.priority]]),
  ),
  text: Object.fromEntries(
    [
      ...['specialorder', 'toxicboost', 'stalwart', 'healer'].map((id) => [
        `ability:${id}`,
        champions.abilities.get(id),
      ]),
      ...['rockslide'].map((id) => [`move:${id}`, champions.moves.get(id)]),
    ].map(([k, e]) => [k, { shortDesc: e.shortDesc, desc: e.desc }]),
  ),
  greninjite: champions.items.get('greninjite').megaStone,
  learnsetCount: Object.keys(
    mode === 'pkmn' ? pkmnChampions.Learnsets : (await load('mods/champions/learnsets.ts')).Learnsets,
  ).length,
}
// FULL=1: every in-Champions entry's data fields too, for fields.mjs.
if (process.env.FULL) {
  const plain = (e) =>
    Object.fromEntries(
      Object.entries(e).filter(([, v]) => typeof v !== 'function' && v !== undefined),
    )
  out.full = {
    species: Object.fromEntries(species.map((s) => [s.id, plain(s)])),
    moves: Object.fromEntries(champions.moves.all().filter(inChampions).map((m) => [m.id, plain(m)])),
    items: Object.fromEntries(champions.items.all().filter(inChampions).map((i) => [i.id, plain(i)])),
    abilities: Object.fromEntries(
      champions.abilities.all().filter(inChampions).map((a) => [a.id, plain(a)]),
    ),
  }
}
console.log(JSON.stringify(out))
