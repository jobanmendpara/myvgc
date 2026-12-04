import { describe, expect, it } from 'vitest'
import {
  addRows,
  derivePictureRows,
  itemIconFile,
  type PictureSources,
  withPin,
} from '../src/picture-rows'

// Made-up species, items and sources: whether PokeAPI has today's pictures is the daily check's
// question (ADR 42), so a test never calls PokeAPI.
const facts = {
  garchomp: { id: 'garchomp', name: 'Garchomp', num: 445, baseSpecies: 'Garchomp' },
  garchompmega: { id: 'garchompmega', name: 'Garchomp-Mega', num: 445, baseSpecies: 'Garchomp' },
  garchompf: { id: 'garchompf', name: 'Garchomp-F', num: 445, baseSpecies: 'Garchomp' },
  syclant: { id: 'syclant', name: 'Syclant', num: 9999, baseSpecies: 'Syclant' },
}

function sources(
  has: { sprites?: string[]; itemIcons?: string[]; pokemon?: Record<string, number> } = {},
): PictureSources {
  return {
    pokemonId: async (name) => has.pokemon?.[name],
    hasSprite: async (file) => has.sprites?.includes(file) ?? false,
    hasItemIcon: async (file) => has.itemIcons?.includes(file) ?? false,
  }
}

const gaps = (species: string[], items: { id: string; name: string }[] = []) => ({
  speciesWithoutSprite: species.map((id) => ({ id, name: facts[id as keyof typeof facts].name })),
  itemsWithoutIcon: items,
  spriteRowsOutsideChampions: [],
  itemIconRowsOutsideChampions: [],
})

const lookUp = (id: string) => facts[id as keyof typeof facts]

describe('itemIconFile', () => {
  it.each([
    ['Heatranite', 'heatranite.png'],
    ["King's Rock", 'kings-rock.png'],
    ['Choice Band', 'choice-band.png'],
    ['Absolite Z', 'absolite-z.png'],
    ['Mr. Mime Orb', 'mr-mime-orb.png'],
  ])('names %s as %s', (name, file) => {
    expect(itemIconFile(name)).toBe(file)
  })
})

describe('derivePictureRows', () => {
  it('names a base species’ file by its National Dex number when PokeAPI has it', async () => {
    const rows = await derivePictureRows(
      gaps(['garchomp']),
      lookUp,
      sources({ sprites: ['445.png'] }),
    )
    expect(rows.sprites).toEqual({ garchomp: '445.png' })
    expect(rows.left).toEqual([])
  })

  it('names a form’s file by PokeAPI’s ID for the form’s lower-cased name', async () => {
    const rows = await derivePictureRows(
      gaps(['garchompmega']),
      lookUp,
      sources({ sprites: ['10058.png'], pokemon: { 'garchomp-mega': 10058 } }),
    )
    expect(rows.sprites).toEqual({ garchompmega: '10058.png' })
  })

  it('leaves out a form PokeAPI doesn’t know by that name, and says so', async () => {
    const rows = await derivePictureRows(gaps(['garchompf']), lookUp, sources())
    expect(rows.sprites).toEqual({})
    expect(rows.left).toEqual([
      {
        kind: 'Sprite',
        id: 'garchompf',
        name: 'Garchomp-F',
        reason: expect.stringContaining('garchomp-f'),
      },
    ])
  })

  it('leaves out a species whose file isn’t at PokeAPI yet, for the next run', async () => {
    const rows = await derivePictureRows(gaps(['syclant']), lookUp, sources())
    expect(rows.sprites).toEqual({})
    expect(rows.left).toEqual([
      {
        kind: 'Sprite',
        id: 'syclant',
        name: 'Syclant',
        reason: expect.stringContaining('9999.png'),
      },
    ])
  })

  it('adds an Item icon whose file exists, and leaves out one whose file doesn’t', async () => {
    const rows = await derivePictureRows(
      gaps(
        [],
        [
          { id: 'choiceband', name: 'Choice Band' },
          { id: 'syclantite', name: 'Syclantite' },
        ],
      ),
      lookUp,
      sources({ itemIcons: ['choice-band.png'] }),
    )
    expect(rows.itemIcons).toEqual({ choiceband: 'choice-band.png' })
    expect(rows.left.map((entry) => entry.id)).toEqual(['syclantite'])
  })

  it('leaves out a species the data has no facts for', async () => {
    const rows = await derivePictureRows(
      { ...gaps([]), speciesWithoutSprite: [{ id: 'ghost', name: 'Ghost' }] },
      () => undefined,
      sources(),
    )
    expect(rows.left).toEqual([
      { kind: 'Sprite', id: 'ghost', name: 'Ghost', reason: expect.any(String) },
    ])
  })
})

const TABLE = `const A = 1
const GENERATED: Record<string, string> = {
  absol: '359.png',
  zangoose: '335.png',
}
const BY_HAND: Record<string, string> = {
  zzz: '1.png',
}
`

describe('addRows', () => {
  it('puts each new row in order among the generated ones, and leaves the rest alone', () => {
    expect(addRows(TABLE, { garchomp: '445.png', abomasnow: '460.png' })).toBe(`const A = 1
const GENERATED: Record<string, string> = {
  abomasnow: '460.png',
  absol: '359.png',
  garchomp: '445.png',
  zangoose: '335.png',
}
const BY_HAND: Record<string, string> = {
  zzz: '1.png',
}
`)
  })

  it('refuses a row that is already there', () => {
    expect(() => addRows(TABLE, { absol: '359.png' })).toThrow(/absol/)
  })

  it('refuses a source with no generated table', () => {
    expect(() => addRows('const A = 1\n', { absol: '359.png' })).toThrow(/GENERATED/)
  })
})

describe('withPin', () => {
  it('changes the pinned commit', () => {
    const before = `export const POKEAPI_SPRITES = {\n  commit: '${'a'.repeat(40)}',\n} as const\n`
    expect(withPin(before, 'b'.repeat(40))).toBe(
      `export const POKEAPI_SPRITES = {\n  commit: '${'b'.repeat(40)}',\n} as const\n`,
    )
  })

  it('refuses something that isn’t a commit', () => {
    expect(() => withPin("commit: '" + 'a'.repeat(40) + "'", 'master')).toThrow()
  })
})
