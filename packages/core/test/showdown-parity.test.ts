// The committed Showdown data against @pkmn 0.11.0, which imported the same commit (DEV-479).
// "Read game data from the extracted JSON" (DEV-480) drops @pkmn, and this file with it.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { ExtractedSet } from '../scripts/showdown-data.ts'
import type { ChampionsMod } from '../src/calendar'
import { champions, learnsetOf, modDexes } from '../src/champions'

const A78551B0 = 'a78551b070769eb22e5261bb220d21153bf5788c'
const MODS: ChampionsMod[] = ['champions', 'championsregmb']

const file = (name: string) =>
  readFileSync(new URL(`../data/showdown/${name}`, import.meta.url), 'utf8')
const extracted = (mod: ChampionsMod) => JSON.parse(file(`${mod}.json`)) as ExtractedSet

const inGame = <T extends { exists: boolean; isNonstandard?: unknown }>(entries: readonly T[]) =>
  entries.filter((entry) => entry.exists && !entry.isNonstandard)

/** Unset fields, which @pkmn gives as null, false or an empty list, are left out of both. */
const unset = <T>(value: T) =>
  value === null || value === false || (Array.isArray(value) && !value.length) ? undefined : value

/** What Champions has, by core's rule: a battle-only form needs a form it changes from. */
function inChampions(species: { name: string; battleOnly?: string | string[] }): boolean {
  return !species.battleOnly || [species.battleOnly].flat().some((n) => champions.species(n))
}

const byId = <T extends { id: string }>(entries: readonly T[], expected: (entry: T) => object) =>
  Object.fromEntries(entries.map((entry) => [entry.id, expected(entry)]))

describe('The extracted data', () => {
  it('records the commit each mod came from, with Showdown’s licence beside it', () => {
    expect(JSON.parse(file('commits.json'))).toEqual({
      champions: A78551B0,
      championsregmb: A78551B0,
    })
    expect(file('LICENSE')).toContain('The MIT License')
  })
})

describe.each(MODS)('The extracted %s data matches @pkmn 0.11.0', (mod) => {
  const dex = modDexes[mod]
  const data = extracted(mod)
  const species = inGame(dex.species.all()).filter(inChampions)

  it('for every species and form', () => {
    expect(
      Object.fromEntries(
        Object.entries(data.species).map(([id, { learnsetId: _, ...entry }]) => [id, entry]),
      ),
    ).toStrictEqual(
      byId(species, (s) =>
        JSON.parse(
          JSON.stringify({
            name: s.name,
            num: s.num,
            tags: unset(s.tags),
            baseSpecies: s.baseSpecies,
            otherFormes: unset(s.otherFormes),
            cosmeticFormes: unset(s.cosmeticFormes),
            battleOnly: unset(s.battleOnly),
            changesFrom: unset(s.changesFrom),
            requiredItem: unset(s.requiredItem),
            abilities: s.abilities,
            baseStats: s.baseStats,
            types: s.types,
            weightkg: s.weightkg,
          }),
        ),
      ),
    )
  })

  it('for the base species Champions doesn’t have', () => {
    const outside = Object.entries(data.outsideBaseSpecies)
    expect(outside.map(([id]) => id)).toContain('floette')
    for (const [id, entry] of outside) {
      const s = dex.species.get(id)
      expect(entry).toEqual({ name: s.name, num: s.num, otherFormes: unset(s.otherFormes) })
    }
  })

  it('for what every species learns', () => {
    const sorted = (moves: readonly string[] | undefined) => moves && [...moves].sort()
    for (const s of species) {
      const theirs = learnsetOf(mod, s)
      expect(sorted(data.learnsets[data.species[s.id]!.learnsetId]), s.id).toEqual(
        sorted(theirs && Object.keys(theirs)),
      )
    }
  })

  it('for every move', () => {
    expect(data.moves).toStrictEqual(
      byId(inGame(dex.moves.all()), (m) =>
        JSON.parse(
          JSON.stringify({
            name: m.name,
            type: m.type,
            category: m.category,
            basePower: m.basePower,
            accuracy: m.accuracy,
            // Showdown's `Dex` applies Champions' 20 PP cap, which @pkmn leaves out. The PP
            // Champions shows is the same either way (`championsPp`).
            pp: Math.min(m.pp, 20),
            noPPBoosts: unset(m.noPPBoosts),
            priority: m.priority,
            target: m.target,
            contact: m.flags.contact ? true : undefined,
            secondaries: unset(m.secondaries)?.map(({ chance }) => ({ chance })),
            desc: m.desc || m.shortDesc,
            shortDesc: m.shortDesc,
          }),
        ),
      ),
    )
  })

  it('for every item', () => {
    expect(data.items).toStrictEqual(
      byId(inGame(dex.items.all()), (i) =>
        JSON.parse(
          JSON.stringify({
            name: i.name,
            megaStone: i.megaStone,
            desc: i.desc || i.shortDesc,
            shortDesc: i.shortDesc,
          }),
        ),
      ),
    )
  })

  it('for every ability', () => {
    expect(data.abilities).toStrictEqual(
      byId(inGame(dex.abilities.all()), (a) => ({
        name: a.name,
        desc: a.desc || a.shortDesc,
        shortDesc: a.shortDesc,
      })),
    )
  })

  it('for every Stat Alignment', () => {
    expect(data.natures).toEqual(byId(inGame(dex.natures.all()), (n) => ({ name: n.name })))
  })

  it('for every alias of those', () => {
    const tables = [
      [dex.species, data.species],
      [dex.moves, data.moves],
      [dex.items, data.items],
      [dex.abilities, data.abilities],
    ] as const
    const aliases = Object.keys(dex.data.Aliases)
    let checked = 0
    for (const [theirs, ours] of tables) {
      for (const alias of aliases) {
        // @pkmn's table carries its own module's `default` export as a key.
        if (alias === 'default') continue
        const entry = theirs.get(alias)
        const target = data.aliases[alias]
        if (target && Object.hasOwn(ours, target)) {
          checked++
          expect(entry.id, alias).toBe(
            // A cosmetic form's alias names the form it comes from, and the look-up makes it.
            'isCosmeticForme' in entry && entry.isCosmeticForme ? entry.id : target,
          )
        } else if (entry.exists && !entry.isNonstandard && entry.id !== alias) {
          expect(Object.hasOwn(ours, entry.id), `${alias} → ${entry.id}`).toBe(false)
        }
      }
    }
    expect(checked).toBeGreaterThan(500)
  })
})
