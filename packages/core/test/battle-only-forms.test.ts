import { describe, expect, it } from 'vitest'
import { champions, championsNames } from '../src'
import { showdownSets } from '../src/champions'

// Picked from the data, since a new Regulation may bring the form any of them changes from.
const WITHOUT_A_SOURCE = Object.values(showdownSets)
  .flatMap((set) => Object.values(set.outside.species))
  .filter(
    (species) =>
      species.battleOnly &&
      [species.battleOnly].flat().every((source) => !champions.species(source)),
  )
  .map((species) => species.name)

describe('battle-only forms whose base species is not in Champions', () => {
  it('are not found as species', () => {
    expect(WITHOUT_A_SOURCE).not.toEqual([])
    expect(WITHOUT_A_SOURCE.filter((form) => champions.species(form))).toEqual([])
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

  it('leaves them out of the names table', () => {
    const names = Object.values(championsNames().species)
    expect(names.filter((name) => WITHOUT_A_SOURCE.includes(name))).toEqual([])
  })
})
