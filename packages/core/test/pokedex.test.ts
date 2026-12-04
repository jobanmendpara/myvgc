import { describe, expect, it } from 'vitest'
import {
  championsNames,
  championsPokedex,
  movesItCanLearn,
  pokemonThatLearn,
  pokemonWithAbility,
  speciesLearnset,
} from '../src'
import { showdownSets } from '../src/champions'
import { gzippedBytesPerEntry } from './size-budget'

// About 57 gzipped bytes an entry. On 2026-12-04, about 79 KB: descriptions and move fields about
// 53 KB, learnsets about 16 KB and the species' fields about 10 KB (DEV-262 estimated about 64 KB,
// leaving out the species' fields).
const MAX_BYTES_PER_ENTRY = 60

describe('championsPokedex', () => {
  const pokedex = championsPokedex()
  const names = championsNames()

  it('has an entry for every species and form, move, item and ability in the names list', () => {
    expect(Object.keys(pokedex.species).sort()).toEqual(Object.keys(names.species).sort())
    expect(Object.keys(pokedex.moves).sort()).toEqual(Object.keys(names.moves).sort())
    expect(Object.keys(pokedex.items).sort()).toEqual(Object.keys(names.items).sort())
    expect(Object.keys(pokedex.abilities).sort()).toEqual(Object.keys(names.abilities).sort())
  })

  it('stays small enough to keep on a phone, about 57 gzipped bytes an entry', () => {
    expect(gzippedBytesPerEntry(pokedex, names)).toBeLessThan(MAX_BYTES_PER_ENTRY)
  })

  describe('a move', () => {
    it('has its category, priority, target, contact and both descriptions', () => {
      expect(pokedex.moves.fakeout).toMatchObject({
        category: 'Physical',
        priority: 3,
        target: 'normal',
        contact: true,
        shortDesc: 'Hits first. First turn out only. 100% flinch chance.',
      })
      expect(pokedex.moves.fakeout!.desc).toContain('cannot be selected')
      expect(pokedex.moves.heatwave).toMatchObject({
        category: 'Special',
        target: 'allAdjacentFoes',
        contact: false,
      })
      expect(pokedex.moves.protect).toMatchObject({ category: 'Status', priority: 4 })
    })

    it('carries Champions’ own text where the mod rewrites it', () => {
      // Champions lowered Iron Head's flinch chance, and may again.
      const [flinch] = showdownSets.champions.moves.ironhead!.secondaries!
      expect(pokedex.moves.ironhead!.shortDesc).toBe(
        `${flinch!.chance}% chance to make the target flinch.`,
      )
    })

    it('has its accuracy, status moves’ too, and none for a move that never misses', () => {
      expect(pokedex.moves.fakeout!.accuracy).toBe(100)
      expect(pokedex.moves.thunderwave!.accuracy).toBe(90)
      expect(pokedex.moves.swordsdance!.accuracy).toBeNull()
      expect(pokedex.moves.aerialace!.accuracy).toBeNull()
    })

    it('lists the species and forms that learn Fake Out, in name order', () => {
      const learners = pokemonThatLearn(pokedex, names.species, 'fakeout')
      // As the data has it, read from the latest Regulation that has each species.
      const inData = Object.keys(names.species).filter((id) => {
        const set = Object.values(showdownSets).find((set) => id in set.species)!
        return set.learnsets[set.species[id]!.learnsetId]?.includes('fakeout')
      })
      expect(learners.map(({ id }) => id).sort()).toEqual(inData.sort())
      expect(learners.map(({ id }) => id)).toEqual(
        expect.arrayContaining(['incineroar', 'kangaskhanmega', 'rillaboom']),
      )
      const ordered = learners.map(({ name }) => name)
      expect(ordered).toEqual([...ordered].sort((a, b) => a.localeCompare(b)))
      expect(pokemonThatLearn(pokedex, names.species, 'notamove')).toEqual([])
    })
  })

  describe('PP, as Champions shows it', () => {
    // A correction sets each stored PP, since a Balance patch changes the data's.
    it.each([
      [5, 8],
      [10, 12],
      [15, 16],
      [20, 20],
      // Champions caps every move at 20 first.
      [30, 20],
    ])('shows a stored %i as %i', (stored, shown) => {
      const { protect } = championsPokedex([
        { move: 'protect', field: 'pp', from: 0, to: stored },
      ]).moves
      expect(protect!.pp).toBe(shown)
    })

    it('is the stored PP for a move that takes no PP boosts', () => {
      expect(pokedex.moves.revivalblessing!.pp).toBe(1)
    })
  })

  describe('a species or form', () => {
    it('has its weight and ability slots, with the hidden ability marked', () => {
      expect(pokedex.species.incineroar).toMatchObject({
        weightkg: 83,
        abilities: ['blaze'],
        hiddenAbility: 'intimidate',
      })
      expect(pokedex.species.garchompmegaz!.abilities).toEqual(['levitate'])
      expect(pokedex.species.garchompmegaz!.hiddenAbility).toBeUndefined()
    })

    it('has no height, because the data doesn’t have it', () => {
      for (const species of Object.values(pokedex.species))
        expect(species).not.toHaveProperty('heightm')
    })

    it('has its base species and the forms Champions has', () => {
      expect(pokedex.species.charizardmegax).toMatchObject({
        baseSpecies: 'charizard',
        forms: ['charizard', 'charizardmegax', 'charizardmegay'],
      })
      expect(pokedex.species.charizard!.forms).toEqual(pokedex.species.charizardmegax!.forms)
    })

    it('takes its first form in Champions as the base when the base species isn’t in it', () => {
      expect('floette' in pokedex.species).toBe(false)
      expect(pokedex.species.floettemega).toMatchObject({
        baseSpecies: 'floetteeternal',
        forms: ['floetteeternal', 'floettemega'],
      })
    })

    it('names the Mega Stone a Mega needs, and the Megas a Mega Stone makes', () => {
      expect(pokedex.species.charizardmegax!.megaStone).toBe('charizarditex')
      expect(pokedex.species.charizard!.megaStone).toBeUndefined()
      expect(pokedex.items.charizarditex!.megas).toEqual(['charizardmegax'])
      expect(pokedex.items.meowsticite!.megas).toEqual(['meowsticmmega', 'meowsticfmega'])
      expect(pokedex.items.sitrusberry!.megas).toBeUndefined()
    })

    it('has the moves it can learn, with a form learning what its base species learns', () => {
      const incineroar = speciesLearnset(pokedex, 'incineroar')
      expect(incineroar).toContain('fakeout')
      expect(incineroar).toContain('partingshot')
      expect(incineroar).not.toContain('moonblast')
      expect(speciesLearnset(pokedex, 'charizardmegax')).toEqual(
        speciesLearnset(pokedex, 'charizard'),
      )
      expect(speciesLearnset(pokedex, 'floettemega')).toContain('moonblast')
      expect(speciesLearnset(pokedex, 'missingno')).toEqual([])
    })

    it('names the moves it can learn, in name order', () => {
      const moves = movesItCanLearn(pokedex, names.moves, 'incineroar')
      expect(moves).toContainEqual({ id: 'fakeout', name: 'Fake Out' })
      expect(moves).toHaveLength(speciesLearnset(pokedex, 'incineroar').length)
      const ordered = moves.map(({ name }) => name)
      expect(ordered).toEqual([...ordered].sort((a, b) => a.localeCompare(b)))
    })

    it('is listed under each of its abilities, the hidden one included', () => {
      const intimidate = pokemonWithAbility(pokedex, names.species, 'intimidate')
      expect(intimidate).toContainEqual({ id: 'incineroar', name: 'Incineroar' })
      expect(pokemonWithAbility(pokedex, names.species, 'blaze')).toContainEqual({
        id: 'incineroar',
        name: 'Incineroar',
      })
      expect(pokemonWithAbility(pokedex, names.species, 'levitate').map(({ id }) => id)).toContain(
        'garchompmegaz',
      )
    })

    it('learns only moves that are in the Pokédex', () => {
      for (const id of Object.keys(pokedex.species)) {
        for (const move of speciesLearnset(pokedex, id)) expect(pokedex.moves).toHaveProperty(move)
      }
    })
  })

  describe('an item or ability', () => {
    it('has both descriptions, the long one falling back to the short one', () => {
      expect(pokedex.abilities.intimidate!.shortDesc).toBe(
        'On switch-in, this Pokemon lowers the Attack of opponents by 1 stage.',
      )
      expect(pokedex.abilities.intimidate!.desc.length).toBeGreaterThan(0)
      expect(pokedex.items.sitrusberry!.shortDesc).toContain('1/4 max HP')
      for (const entry of [
        ...Object.values(pokedex.moves),
        ...Object.values(pokedex.items),
        ...Object.values(pokedex.abilities),
      ]) {
        expect(entry.shortDesc).not.toBe('')
        expect(entry.desc).not.toBe('')
      }
    })
  })

  describe('Champions’ corrections to stale text', () => {
    it('says Milk Drink can heal an ally', () => {
      expect(pokedex.moves.milkdrink!.shortDesc).toBe(
        'Heals the user or an ally by 50% of its max HP.',
      )
      expect(pokedex.moves.milkdrink!.desc).toContain('adjacent ally')
    })

    it('says Run Away keeps the Pokémon from being trapped', () => {
      expect(pokedex.abilities.runaway!.shortDesc).toBe('This Pokemon can’t be trapped.')
      expect(pokedex.abilities.runaway!.desc).toContain('can always switch out')
    })

    it.each(['angershell', 'berserk', 'colorchange', 'emergencyexit', 'pickpocket', 'wimpout'])(
      'says %s still works when Sheer Force removed the secondary effect',
      (ability) => {
        expect(pokedex.abilities[ability]!.desc).not.toContain('is prevented')
        expect(pokedex.abilities[ability]!.desc).toContain(
          'This effect still applies if the move had a secondary effect removed by the Sheer Force Ability.',
        )
      },
    )

    it('says a Ghost-type Curse aimed at an ally curses a random foe', () => {
      expect(pokedex.moves.curse!.desc).toContain(
        'If a Ghost type aims it at an ally, it curses a random foe instead.',
      )
    })

    it('says Disable doesn’t stop a move that can’t be used twice in a row', () => {
      expect(pokedex.moves.disable!.desc).toContain('Gigaton Hammer')
    })

    it('says Encore switches the move the target already chose at once', () => {
      expect(pokedex.moves.encore!.desc).toContain("so it moves at the repeated move's priority")
    })

    it('says No Retreat fails only once it has been used', () => {
      expect(pokedex.moves.noretreat!.desc).toContain(
        'Fails if the user has already used this move since it became active.',
      )
    })
  })
})
