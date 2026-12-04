// Derives the rows that fill the Sprite and Item icon gaps by rule (ADR 42, DEV-483), and writes
// them into the tables' source. No I/O: whether PokeAPI has a file or knows a name comes in as
// `PictureSources`, so this is tested without a network. `scripts/bump-pictures.ts` supplies them.
import type { PictureGaps } from './picture-gaps'

/** What the data says about a species or form, which names its Sprite. */
export interface SpeciesFacts {
  id: string
  name: string
  /** The National Dex number. A form has its base species'. */
  num: number
  baseSpecies: string
}

/** What PokeAPI's `sprites` repository and its API have, at the commit being bumped to. */
export interface PictureSources {
  /** PokeAPI's ID for the Pokémon it names, such as `heatran-mega`, or undefined if it has none. */
  pokemonId(name: string): Promise<number | undefined>
  /** Whether the Sprites folder has this file. */
  hasSprite(file: string): Promise<boolean>
  /** Whether the Item icons folder has this file. */
  hasItemIcon(file: string): Promise<boolean>
}

/** A gap the rule can't fill yet, with why. */
export interface LeftOut {
  kind: 'Sprite' | 'Item icon'
  id: string
  name: string
  reason: string
}

export interface PictureRows {
  sprites: Record<string, string>
  itemIcons: Record<string, string>
  left: LeftOut[]
}

/**
 * The Item icon file for an item, by PokeAPI's rule: lower-cased, `'` and `.` dropped, other runs
 * of characters turned into `-` ("King's Rock" is `kings-rock.png`).
 */
export function itemIconFile(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/['.]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${slug}.png`
}

/**
 * Rows for the gaps whose files exist. A base species is its National Dex number; a form is the ID
 * PokeAPI gives its lower-cased name (`Heatran-Mega` is `heatran-mega`). A gap the rule can't
 * name, or whose file isn't there yet, is left out and returned in `left`, for the next run and the
 * report.
 */
export async function derivePictureRows(
  gaps: PictureGaps,
  speciesFacts: (id: string) => SpeciesFacts | undefined,
  sources: PictureSources,
): Promise<PictureRows> {
  const rows: PictureRows = { sprites: {}, itemIcons: {}, left: [] }
  const leave = (kind: LeftOut['kind'], id: string, name: string, reason: string) =>
    rows.left.push({ kind, id, name, reason })

  for (const { id, name } of gaps.speciesWithoutSprite) {
    const facts = speciesFacts(id)
    if (!facts) {
      leave('Sprite', id, name, 'The data has no entry for it.')
      continue
    }
    let file: string
    if (facts.name === facts.baseSpecies) {
      file = `${facts.num}.png`
    } else {
      const pokeapiName = facts.name.toLowerCase()
      const pokemonId = await sources.pokemonId(pokeapiName)
      if (pokemonId === undefined) {
        leave('Sprite', id, name, `PokeAPI has no Pokémon named \`${pokeapiName}\`.`)
        continue
      }
      file = `${pokemonId}.png`
    }
    if (await sources.hasSprite(file)) rows.sprites[id] = file
    else leave('Sprite', id, name, `PokeAPI doesn’t have \`${file}\` yet.`)
  }

  for (const { id, name } of gaps.itemsWithoutIcon) {
    const file = itemIconFile(name)
    if (await sources.hasItemIcon(file)) rows.itemIcons[id] = file
    else leave('Item icon', id, name, `PokeAPI doesn’t have \`${file}\` yet.`)
  }
  return rows
}

const GENERATED = /(const GENERATED: Record<string, string> = \{\n)([\s\S]*?)(\n\}\n)/

/** The source of a table with `rows` added to its generated rows, kept in order by ID. */
export function addRows(source: string, rows: Record<string, string>): string {
  const match = GENERATED.exec(source)
  if (!match) throw new Error('The source has no `const GENERATED` table to add rows to.')
  const idOf = (line: string) => /^\s*(\w+):/.exec(line)?.[1] ?? ''
  const lines = match[2]!.split('\n')
  for (const [id, file] of Object.entries(rows)) {
    if (lines.some((line) => idOf(line) === id))
      throw new Error(`There is already a row for ${id}.`)
    lines.push(`  ${id}: '${file}',`)
  }
  // Comment lines inside the table have no ID: keep a line's comments with the row after them.
  const sorted = lines
    .reduce<string[][]>((groups, line) => {
      const last = groups.at(-1)
      if (last && idOf(last.at(-1)!) === '') last.push(line)
      else groups.push([line])
      return groups
    }, [])
    .sort((a, b) => idOf(a.at(-1)!).localeCompare(idOf(b.at(-1)!)))
  return source.replace(
    GENERATED,
    (_, head: string, _body: string, tail: string) => `${head}${sorted.flat().join('\n')}${tail}`,
  )
}

/** The source of `sprites.ts` pinned to another PokeAPI commit. */
export function withPin(source: string, commit: string): string {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`${commit} isn’t a full commit hash.`)
  const pinned = /(commit: ')[0-9a-f]{40}(')/
  if (!pinned.test(source)) throw new Error('The source has no pinned commit.')
  return source.replace(pinned, `$1${commit}$2`)
}
