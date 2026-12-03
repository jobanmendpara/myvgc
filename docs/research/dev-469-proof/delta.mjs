// The base-data delta a generator would write: Showdown's base entries (functions dropped, text
// merged, pkmn/ps's dropped fields dropped) that differ from @pkmn/dex's gen9 data.
// Usage: node delta.mjs <repo-with-@pkmn> <showdown-data-dir>
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const [repo, sdData] = process.argv.slice(2)
const req = createRequire(path.join(repo, 'packages/core/package.json'))
const { Dex } = req('@pkmn/dex')
const load = async (rel) => import(pathToFileURL(path.join(sdData, rel)).href)
const DROP = ['heightm', 'color', 'contestType', 'spritenum', 'rating']

// JSON round trip drops functions, like @pkmn's JSON data files.
const plain = (entry) => {
  const copy = JSON.parse(JSON.stringify(entry))
  for (const key of DROP) delete copy[key]
  return copy
}
const tables = {
  Abilities: ['abilities.ts', 'Abilities', 'text/abilities.ts', 'AbilitiesText'],
  Items: ['items.ts', 'Items', 'text/items.ts', 'ItemsText'],
  Moves: ['moves.ts', 'Moves', 'text/moves.ts', 'MovesText'],
  Species: ['pokedex.ts', 'Pokedex'],
  FormatsData: ['formats-data.ts', 'FormatsData'],
}
for (const [key, [file, name, textFile, textName]] of Object.entries(tables)) {
  const data = (await load(file))[name]
  const text = textFile ? (await load(textFile))[textName] : {}
  const ours = Dex.data[key]
  const changed = []
  for (const id in data) {
    const entry = plain(data[id])
    if (text[id]?.desc) entry.desc = text[id].desc
    if (text[id]?.shortDesc) entry.shortDesc = text[id].shortDesc
    const theirs = ours[id] ? plain(ours[id]) : undefined
    if (!theirs) {
      changed.push(`+${id}`)
      continue
    }
    const fields = [...new Set([...Object.keys(entry), ...Object.keys(theirs)])].filter(
      (f) => JSON.stringify(entry[f]) !== JSON.stringify(theirs[f]),
    )
    if (fields.length) changed.push(`${id}(${fields.join(',')})`)
  }
  const removed = Object.keys(ours).filter((id) => !(id in data))
  console.log(key, 'changed', changed.length, changed.join(' '), '| removed', removed.length, removed.join(' '))
}
