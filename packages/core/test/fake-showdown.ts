// The parts of Showdown's `Dex` the extractor reads, small enough to break one at a time.
type Entry = Record<string, unknown>
type Table = 'species' | 'moves' | 'items' | 'abilities' | 'natures' | 'types'
type Text = Record<
  'Moves' | 'Items' | 'Abilities',
  Record<string, { desc: string; shortDesc: string }>
>

const entry = (id: string, fields: Entry = {}): Entry => ({
  id,
  name: id,
  exists: true,
  isNonstandard: null,
  ...fields,
})

const species = () =>
  entry('incineroar', {
    num: 727,
    tags: [],
    baseSpecies: 'incineroar',
    otherFormes: null,
    cosmeticFormes: null,
    battleOnly: undefined,
    changesFrom: undefined,
    requiredItem: undefined,
    abilities: { 0: 'blaze' },
    baseStats: { hp: 95, atk: 115, def: 90, spa: 80, spd: 90, spe: 60 },
    types: ['Fire', 'Dark'],
    weightkg: 83,
  })

const move = (id: string) =>
  entry(id, {
    type: 'Normal',
    category: 'Physical',
    basePower: 40,
    accuracy: 100,
    pp: 10,
    noPPBoosts: false,
    priority: 0,
    target: 'normal',
    flags: { contact: 1 },
    secondaries: [{ chance: 100 }],
  })

function mod() {
  return {
    species: [species()],
    moves: [move('fakeout')],
    items: [entry('leftovers', { megaStone: undefined })],
    abilities: [entry('blaze')],
    natures: [entry('adamant')],
    types: [entry('fire', { damageTaken: { Water: 1 } })],
  } satisfies Record<Table, Entry[]>
}

const text = (): Text => {
  const described = (id: string) => ({ [id]: { desc: 'Long.', shortDesc: 'Short.' } })
  return {
    Moves: described('fakeout'),
    Items: described('leftovers'),
    Abilities: described('blaze'),
  }
}

export function fakeShowdown() {
  const mods = { champions: mod(), championsregmb: mod() }
  const texts = { base: text(), champions: text(), championsregmb: text() }
  const learnsets = [{ species: { id: 'incineroar' }, learnset: { fakeout: ['9M'] } }]
  const parents = { base: '', champions: 'base', championsregmb: 'champions' }

  const modDex = (id: keyof typeof texts) => {
    const tables = mods[id === 'base' ? 'champions' : id]
    const table = (name: Table) => ({
      all: () => tables[name],
      // Like Showdown, it answers for any name.
      get: (wanted: string) =>
        tables[name].find((found) => found.id === wanted) ?? entry(wanted, { exists: false }),
    })
    return {
      parentMod: parents[id],
      species: { ...table('species'), getFullLearnset: () => learnsets },
      moves: table('moves'),
      items: table('items'),
      abilities: table('abilities'),
      natures: table('natures'),
      types: table('types'),
      loadTextData: () => texts[id],
      loadAliases: () => new Map([['incin', 'incineroar']]),
    }
  }
  const dexes = {
    base: modDex('base'),
    champions: modDex('champions'),
    championsregmb: modDex('championsregmb'),
  }
  return {
    Dex: { dexes, mod: (id: string) => dexes[id as keyof typeof dexes] },
    mods: mods as Record<keyof typeof mods, Record<Table, Entry[]>>,
    text: texts,
    learnsets,
    move,
  }
}
