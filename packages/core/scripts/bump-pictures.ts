// `pnpm --filter @myvgc/core pictures:bump --out <folder>`: fills the Sprite and Item icon gaps
// that PokeAPI can fill now (ADR 42, DEV-483). Run by .github/workflows/image-bump.yml, which then
// runs `pnpm sprites:update` to fetch the files.
//
// It finds the gaps (`pictureGaps`), derives each row by rule (`derivePictureRows`), checks that the
// file exists at the newest commit of PokeAPI/sprites, adds the rows to `src/sprites.ts` and
// `src/icons.ts` and moves the pin to that commit. A gap it can't fill is left for the next run and
// named in the PR's body. With nothing to add it writes nothing and says why on stderr; otherwise it
// writes `title.txt` and `body.md` to the folder.
//
// Needs `git` and a network. No token: it reads public files and PokeAPI's open API.
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { modDexes } from '../src/champions.ts'
import { POKEAPI_ICONS } from '../src/icons.ts'
import { pictureGaps } from '../src/picture-gaps.ts'
import {
  addRows,
  derivePictureRows,
  type PictureSources,
  type SpeciesFacts,
  withPin,
} from '../src/picture-rows.ts'
import { POKEAPI_SPRITES } from '../src/sprites.ts'

const { values: options } = parseArgs({ options: { out: { type: 'string' } } })
if (!options.out) throw new Error('Usage: pictures:bump --out <folder>')
const out = options.out

const src = (file: string) => new URL(`../src/${file}`, import.meta.url)

const gaps = pictureGaps()
if (gaps.speciesWithoutSprite.length + gaps.itemsWithoutIcon.length === 0) {
  console.error('No gaps: every species, form and held item has a picture.')
  process.exit(0)
}

const commit = execFileSync(
  'git',
  ['ls-remote', `https://github.com/${POKEAPI_SPRITES.repository}.git`, 'HEAD'],
  { encoding: 'utf8' },
).split('\t')[0]!

const raw = (folder: string, file: string) =>
  `https://raw.githubusercontent.com/${POKEAPI_SPRITES.repository}/${commit}/${folder}/${file}`

/** Whether a file exists: a 404 says no, and anything else that isn't a 200 stops the run. */
async function exists(url: string): Promise<boolean> {
  const response = await fetch(url, { method: 'HEAD' })
  if (response.status === 404) return false
  if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`)
  return true
}

const sources: PictureSources = {
  async pokemonId(name) {
    const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(name)}`)
    if (response.status === 404) return undefined
    if (!response.ok) throw new Error(`PokeAPI ${name}: ${response.status} ${response.statusText}`)
    return ((await response.json()) as { id: number }).id
  },
  hasSprite: (file) => exists(raw(POKEAPI_SPRITES.folder, file)),
  hasItemIcon: (file) => exists(raw(POKEAPI_ICONS.itemFolder, file)),
}

/** A species or form's facts from the first Regulation's data that has it. */
function speciesFacts(id: string): SpeciesFacts | undefined {
  for (const modDex of Object.values(modDexes)) {
    const species = modDex.species.get(id)
    if (species.exists) {
      return { id, name: species.name, num: species.num, baseSpecies: species.baseSpecies }
    }
  }
  return undefined
}

const rows = await derivePictureRows(gaps, speciesFacts, sources)
const sprites = Object.keys(rows.sprites).length
const itemIcons = Object.keys(rows.itemIcons).length

for (const entry of rows.left) {
  console.error(`Left out ${entry.kind} ${entry.name} (${entry.id}): ${entry.reason}`)
}
if (sprites + itemIcons === 0) {
  console.error('Nothing to add yet.')
  process.exit(0)
}

const spritesSource = await readFile(src('sprites.ts'), 'utf8')
await writeFile(src('sprites.ts'), withPin(addRows(spritesSource, rows.sprites), commit))
const iconsSource = await readFile(src('icons.ts'), 'utf8')
await writeFile(src('icons.ts'), addRows(iconsSource, rows.itemIcons))

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
const parts = [
  sprites > 0 && plural(sprites, 'Sprite', 'Sprites'),
  itemIcons > 0 && plural(itemIcons, 'Item icon', 'Item icons'),
].filter(Boolean)
const title = `Image bump: ${parts.join(' and ')} from PokeAPI/sprites@${commit.slice(0, 7)}`

const list = (entries: Record<string, string>, names: { id: string; name: string }[]) =>
  names
    .filter(({ id }) => Object.hasOwn(entries, id))
    .map(({ id, name }) => `- ${name} (\`${id}\`): \`${entries[id]}\``)
const body = [
  `Adds the pictures PokeAPI now has for Champions' missing Sprites and Item icons (ADR 42), and moves the pin to [\`${commit.slice(0, 7)}\`](https://github.com/${POKEAPI_SPRITES.repository}/commit/${commit}).`,
  sprites > 0 && `### Sprites\n\n${list(rows.sprites, gaps.speciesWithoutSprite).join('\n')}`,
  itemIcons > 0 && `### Item icons\n\n${list(rows.itemIcons, gaps.itemsWithoutIcon).join('\n')}`,
  rows.left.length > 0 &&
    `### Left out\n\nStill missing; the daily report keeps listing them.\n\n${rows.left
      .map((entry) => `- ${entry.kind} ${entry.name} (\`${entry.id}\`): ${entry.reason}`)
      .join('\n')}`,
]
  .filter(Boolean)
  .join('\n\n')

await mkdir(out, { recursive: true })
await writeFile(join(out, 'title.txt'), `${title}\n`)
await writeFile(join(out, 'body.md'), `${body}\n`)
console.error(title)
