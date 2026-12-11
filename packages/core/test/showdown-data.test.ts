import { describe, expect, it } from 'vitest'
import { championsMods, commitDate, extractSet, planExtraction } from '../scripts/showdown-data.ts'
import { fakeShowdown } from './fake-showdown'

describe('Extracting a Champions mod from Showdown', () => {
  it('keeps only what Champions has', () => {
    const showdown = fakeShowdown()
    showdown.mods.champions.moves.push({ ...showdown.move('tackle'), isNonstandard: 'Past' })
    expect(Object.keys(extractSet(showdown.Dex, 'champions').moves)).toEqual(['fakeout'])
  })

  it('keeps the name of what Champions lacks, and a species’ banned categories', () => {
    const showdown = fakeShowdown()
    showdown.mods.champions.species.push({
      ...showdown.mods.champions.species[0]!,
      id: 'mew',
      name: 'Mew',
      num: 151,
      tags: ['Mythical'],
      baseSpecies: 'Mew',
      isNonstandard: 'Past',
    })
    for (const name of ['Hidden Power', 'Hidden Power Water']) {
      showdown.mods.champions.moves.push({
        ...showdown.move('hiddenpower'),
        name,
        isNonstandard: 'Past',
      })
    }
    expect(extractSet(showdown.Dex, 'champions').outside).toEqual({
      species: {
        mew: {
          name: 'Mew',
          num: 151,
          tags: ['Mythical'],
          baseSpecies: 'Mew',
          abilities: { 0: 'blaze' },
        },
      },
      moves: { hiddenpower: { name: 'Hidden Power' } },
      items: {},
      abilities: {},
    })
  })

  it('keeps a species’ only ability, even one Showdown marks as not in the game', () => {
    const showdown = fakeShowdown()
    showdown.mods.champions.abilities[0]!.isNonstandard = 'Future'
    const set = extractSet(showdown.Dex, 'champions')
    expect(Object.keys(set.abilities)).toEqual(['blaze'])
    expect(set.outside.abilities).toEqual({})
  })

  it('leaves out a marked ability that is one of several a species has', () => {
    const showdown = fakeShowdown()
    showdown.mods.champions.species[0]!.abilities = { 0: 'blaze', H: 'intimidate' }
    showdown.mods.champions.abilities.push({
      ...showdown.mods.champions.abilities[0]!,
      id: 'intimidate',
      name: 'intimidate',
      isNonstandard: 'Future',
    })
    expect(Object.keys(extractSet(showdown.Dex, 'champions').abilities)).toEqual(['blaze'])
  })

  it('lists every Champions mod Showdown has', () => {
    expect(championsMods(fakeShowdown().Dex)).toEqual(['champions', 'championsregmb'])
  })

  it('leaves out a battle-only form of a species Champions lacks', () => {
    const showdown = fakeShowdown()
    showdown.mods.champions.species.push({
      ...showdown.mods.champions.species[0]!,
      id: 'meloettapirouette',
      battleOnly: 'Meloetta',
    })
    expect(Object.keys(extractSet(showdown.Dex, 'champions').species)).toEqual(['incineroar'])
  })

  it.each([
    ['a move that makes contact', { flags: {} }],
    ['a secondary effect with a chance', { secondaries: [{ odds: 100 }] }],
  ])('throws when a mod no longer has %s', (what, change) => {
    const showdown = fakeShowdown()
    Object.assign(showdown.mods.champions.moves[0]!, change)
    expect(() => extractSet(showdown.Dex, 'champions')).toThrow(what)
  })

  it('throws when a mod no longer says what it inherits from', () => {
    const showdown = fakeShowdown()
    delete (showdown.Dex.dexes.champions as { parentMod?: string }).parentMod
    expect(() => extractSet(showdown.Dex, 'champions')).toThrow('no field "parentMod"')
  })

  it('throws for a mod Showdown doesn’t have', () => {
    expect(() => extractSet(fakeShowdown().Dex, 'championsregzz')).toThrow(
      'Showdown has no mod "championsregzz".',
    )
  })

  it.each([
    ['species', 'weightkg'],
    ['species', 'tags'],
    ['species', 'requiredItem'],
    ['moves', 'noPPBoosts'],
    ['moves', 'secondaries'],
    ['items', 'megaStone'],
    ['abilities', 'name'],
    ['types', 'damageTaken'],
  ] as const)('throws when %s lose the field %s', (table, field) => {
    const showdown = fakeShowdown()
    delete showdown.mods.champions[table][0]![field]
    expect(() => extractSet(showdown.Dex, 'champions')).toThrow(`no field "${field}"`)
  })

  it('throws when a field changes its type', () => {
    const showdown = fakeShowdown()
    showdown.mods.champions.moves[0]!.basePower = '40'
    expect(() => extractSet(showdown.Dex, 'champions')).toThrow('"basePower"')
  })

  it('throws when an entry has no description', () => {
    const showdown = fakeShowdown()
    showdown.text.champions.Moves.fakeout = { desc: '', shortDesc: '' }
    expect(() => extractSet(showdown.Dex, 'champions')).toThrow('"desc"')
  })

  it('throws when a table is empty', () => {
    const showdown = fakeShowdown()
    showdown.mods.champions.abilities.length = 0
    expect(() => extractSet(showdown.Dex, 'champions')).toThrow('no abilities')
  })

  it('throws when a species that should have a learnset has none', () => {
    const showdown = fakeShowdown()
    showdown.learnsets.length = 0
    expect(() => extractSet(showdown.Dex, 'champions')).toThrow('no learnset')
  })

  it('gives a mod its parent’s text where it has none of its own', () => {
    const showdown = fakeShowdown()
    showdown.text.base.Moves.fakeout = { desc: 'Base.', shortDesc: 'Base.' }
    showdown.text.champions.Moves.fakeout = { desc: 'Champions.', shortDesc: 'Champions.' }
    showdown.text.championsregmb.Moves.fakeout = { desc: 'Base.', shortDesc: 'Own.' }
    expect(extractSet(showdown.Dex, 'championsregmb').moves.fakeout).toMatchObject({
      desc: 'Champions.',
      shortDesc: 'Own.',
    })
  })
})

describe('Planning an extraction', () => {
  const frozen = { championsregmc: { commit: 'a'.repeat(40), showdownMod: 'champions' } }
  const next = 'b'.repeat(40)
  const mods = ['championsregmb', 'championsregmc', 'champions']
  const asNamed = (mod: string) => ({ mod, showdownMod: mod })

  it('never regenerates a frozen mod', () => {
    expect(
      planExtraction(mods, next, frozen, { championsregmc: frozen.championsregmc.commit }),
    ).toEqual(new Map([[next, [asNamed('championsregmb'), asNamed('champions')]]]))
  })

  it('extracts a frozen mod that has no data from the Showdown mod at its own commit', () => {
    expect(planExtraction(mods, next, frozen, {})).toEqual(
      new Map([
        [next, [asNamed('championsregmb'), asNamed('champions')]],
        [frozen.championsregmc.commit, [{ mod: 'championsregmc', showdownMod: 'champions' }]],
      ]),
    )
  })

  it('refuses anything but a full commit hash', () => {
    expect(() => planExtraction(mods, 'master', frozen, {})).toThrow('full commit hash')
  })
})

describe('Dating a commit', () => {
  it('writes git’s Unix seconds as a UTC timestamp, as GitHub gives it', () => {
    expect(commitDate('1796893506\n')).toBe('2026-12-10T09:05:06Z')
  })

  it('refuses what is not a time', () => {
    for (const text of ['', 'yesterday', '0', '1.5']) {
      expect(() => commitDate(text)).toThrow(/not a commit time/)
    }
  })
})
