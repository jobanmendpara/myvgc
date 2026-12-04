import { describe, expect, it } from 'vitest'
import { champions, championsNames } from '../src'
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
