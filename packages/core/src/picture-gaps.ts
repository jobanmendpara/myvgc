// Which Sprites and Item icons are out of step with Champions (ADR 42). A Data bump may merge
// with some missing, so this is a scheduled report and not a required test.
import { championsNames } from './champions'
import { ITEM_ICON_FILES } from './icons'
import type { Named, NamesTable } from './names-list'
import { SPRITE_FILES } from './sprites'

export interface PictureGaps {
  /** Champions species and forms with no row in SPRITE_FILES. */
  speciesWithoutSprite: Named[]
  /** Champions held items with no row in ITEM_ICON_FILES. */
  itemsWithoutIcon: Named[]
  /** Showdown IDs with a Sprite row that are no longer a species or form in Champions. */
  spriteRowsOutsideChampions: string[]
  /** Showdown IDs with an Item icon row that are no longer a held item in Champions. */
  itemIconRowsOutsideChampions: string[]
}

function compare(names: NamesTable, rows: Readonly<Record<string, string>>) {
  return {
    missing: Object.entries(names)
      .filter(([id]) => !Object.hasOwn(rows, id))
      .map(([id, name]) => ({ id, name })),
    extra: Object.keys(rows).filter((id) => !Object.hasOwn(names, id)),
  }
}

/** The gaps between Champions' species and held items and the picture tables. */
export function pictureGaps(
  names: { species: NamesTable; items: NamesTable } = championsNames(),
  tables: {
    sprites: Readonly<Record<string, string>>
    itemIcons: Readonly<Record<string, string>>
  } = { sprites: SPRITE_FILES, itemIcons: ITEM_ICON_FILES },
): PictureGaps {
  const sprites = compare(names.species, tables.sprites)
  const itemIcons = compare(names.items, tables.itemIcons)
  return {
    speciesWithoutSprite: sprites.missing,
    itemsWithoutIcon: itemIcons.missing,
    spriteRowsOutsideChampions: sprites.extra,
    itemIconRowsOutsideChampions: itemIcons.extra,
  }
}

/** The gaps as Markdown, a heading and a list for each kind; empty when there are none. */
export function pictureGapsReport(gaps: PictureGaps): string {
  const named = ({ id, name }: Named) => `${name} (\`${id}\`)`
  const bare = (id: string) => `\`${id}\``
  const sections: [string, string[]][] = [
    ['Species and forms with no Sprite', gaps.speciesWithoutSprite.map(named)],
    ['Held items with no Item icon', gaps.itemsWithoutIcon.map(named)],
    ['Sprite rows for no species or form in Champions', gaps.spriteRowsOutsideChampions.map(bare)],
    ['Item icon rows for no held item in Champions', gaps.itemIconRowsOutsideChampions.map(bare)],
  ]
  return sections
    .filter(([, lines]) => lines.length > 0)
    .map(([heading, lines]) => `### ${heading}\n\n${lines.map((line) => `- ${line}`).join('\n')}`)
    .join('\n\n')
}
