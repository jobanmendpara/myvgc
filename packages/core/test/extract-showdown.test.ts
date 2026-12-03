import { describe, expect, it } from 'vitest'
import { extractSet, planExtraction } from '../scripts/showdown-data.ts'
import { fakeShowdown } from './fake-showdown'

describe('Extracting a Champions mod from Showdown', () => {
  it('keeps only what Champions has', () => {
    const showdown = fakeShowdown()
    showdown.mods.champions.moves.push({ ...showdown.move('tackle'), isNonstandard: 'Past' })
    expect(Object.keys(extractSet(showdown.Dex, 'champions').moves)).toEqual(['fakeout'])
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

  it('takes no learnset from a species Champions lacks', () => {
    const showdown = fakeShowdown()
    showdown.mods.champions.species[0]!.battleOnly = 'Meloetta'
    showdown.learnsets[0]!.species.id = 'meloetta'
    const set = extractSet(showdown.Dex, 'champions')
    expect(set.species.incineroar).not.toHaveProperty('learnsetId')
    expect(set.learnsets).toEqual({})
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
  const frozen = { champions: 'a'.repeat(40) }
  const next = 'b'.repeat(40)
  const mods = ['champions', 'championsregmb']

  it('never regenerates a frozen mod', () => {
    expect(planExtraction(mods, next, frozen, { champions: frozen.champions })).toEqual(
      new Map([[next, ['championsregmb']]]),
    )
  })

  it('extracts a frozen mod that has no data from its own commit', () => {
    expect(planExtraction(mods, next, frozen, {})).toEqual(
      new Map([
        [next, ['championsregmb']],
        [frozen.champions, ['champions']],
      ]),
    )
  })

  it('refuses anything but a full commit hash', () => {
    expect(() => planExtraction(mods, 'master', frozen, {})).toThrow('full commit hash')
  })
})
