import { describe, expect, it } from 'vitest'
import {
  champions,
  championsNames,
  displayName,
  nameBuild,
  nameBuildFrom,
  speciesNameOf,
} from '../src'
import { showdownSets } from '../src/champions'

describe('battle-only forms whose base species is not in Champions', () => {
  // Checked over every form listed rather than named ones, since a new Regulation may bring the
  // form any one of them changes from.
  it('are left out of the names list', () => {
    const listed = championsNames().species
    const battleOnly = Object.values(showdownSets)
      .flatMap((set) => Object.entries(set.species))
      .filter(([id, species]) => id in listed && species.battleOnly)
    expect(battleOnly).not.toEqual([])
    const withoutASource = battleOnly.filter(
      ([, species]) => ![species.battleOnly!].flat().some((source) => champions.species(source)),
    )
    expect(withoutASource.map(([id]) => id)).toEqual([])
  })

  // A Pokémon build saved while core still accepted these keeps the form, and is judged illegal.
  it.each([
    ['meloettapirouette', 'Meloetta-Pirouette'],
    ['miniormeteor', 'Minior-Meteor'],
    ['cramorantgulping', 'Cramorant-Gulping'],
    ['cramorantgorging', 'Cramorant-Gorging'],
    ['eiscuenoice', 'Eiscue-Noice'],
    ['ogerpontealtera', 'Ogerpon-Teal-Tera'],
    ['ogerponwellspringtera', 'Ogerpon-Wellspring-Tera'],
    ['ogerponhearthflametera', 'Ogerpon-Hearthflame-Tera'],
    ['ogerponcornerstonetera', 'Ogerpon-Cornerstone-Tera'],
    ['terapagosterastal', 'Terapagos-Terastal'],
  ])('still names a saved build of %s, without offering it', (id, name) => {
    const names = championsNames()
    const statPoints = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
    const saved = { species: id, moves: [], statPoints }

    expect(displayName('species', id)).toBe(name)
    expect(nameBuild(saved).names.species).toBe(name)
    expect(nameBuildFrom(saved, names).names.species).toBe(name)
    expect(speciesNameOf(names, id)).toBe(name)
    expect(names.species).not.toHaveProperty(id)
    expect(champions.species(name)).toBeUndefined()
  })

  it('names a species by its ID when neither list has it, or there is no list yet', () => {
    expect(speciesNameOf(championsNames(), 'notapokemon')).toBe('notapokemon')
    expect(speciesNameOf(undefined, 'incineroar')).toBe('incineroar')
  })

  it('keeps a form whose base species is in Champions', () => {
    expect(champions.species('Rotom-Wash')?.id).toBe('rotomwash')
  })

  it.each(['Charizard-Mega-X', 'Floette-Mega'])(
    'keeps %s, a battle-only form whose source form is in Champions',
    (form) => {
      expect(champions.species(form)).toBeDefined()
      expect(Object.keys(championsNames().species)).toContain(champions.species(form)!.id)
    },
  )
})
