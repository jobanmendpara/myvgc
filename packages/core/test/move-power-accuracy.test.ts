import { describe, expect, it } from 'vitest'
import { championsNames, championsPokedex, movePowerAccuracy } from '../src'

const names = championsNames()
const pokedex = championsPokedex()

/** A move as the device sees it once both the names list and the Pokédex's details are in. */
const shown = (move: string) => movePowerAccuracy(names.powerAndAccuracy[move], pokedex.moves[move])

describe("A move's power and accuracy", () => {
  it('shows both numbers', () => {
    expect(shown('flamethrower')).toEqual({
      power: '90',
      accuracy: '100%',
      short: '90/100',
      label: 'Power 90, accuracy 100%',
    })
  })

  it('shows a dash for a move that never misses', () => {
    expect(shown('aerialace')).toEqual({
      power: '60',
      accuracy: '—',
      short: '60/—',
      label: 'Power 60, never misses',
    })
  })

  it('shows power that varies as "Varies", or a dash where there is little room', () => {
    expect(shown('lowkick')).toEqual({
      power: 'Varies',
      accuracy: '100%',
      short: '—/100',
      label: 'Power varies, accuracy 100%',
    })
  })

  it("shows no power for a status move, and its own accuracy from the Pokédex's details", () => {
    expect(shown('thunderwave')).toEqual({
      power: '—',
      accuracy: '90%',
      short: '—/90',
      label: 'No power, accuracy 90%',
    })
    expect(shown('swordsdance')).toMatchObject({ power: '—', accuracy: '—' })
  })

  it("reads the same from the names list alone, before the Pokédex's details arrive", () => {
    for (const move of ['flamethrower', 'aerialace', 'lowkick'])
      expect(movePowerAccuracy(names.powerAndAccuracy[move])).toEqual(shown(move))
  })

  it('shows "…" for what nothing on the device knows yet', () => {
    expect(movePowerAccuracy(undefined)).toEqual({
      power: '…',
      accuracy: '…',
      short: '…/…',
      label: 'Power not loaded yet, accuracy not loaded yet',
    })
  })
})
