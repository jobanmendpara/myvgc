import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { champions, judgeTeam } from '../src'

describe('Looking a name up in the Champions data', () => {
  it.each(['Alolan Raichu', 'Raichu-A', 'raichu alola'])('reads %s as Raichu-Alola', (name) => {
    expect(champions.species(name)?.id).toBe('raichualola')
  })

  it('follows Showdown’s aliases and finds cosmetic forms', () => {
    expect(champions.species('Mega Charizard X')?.id).toBe('charizardmegax')
    expect(champions.species('Vivillon-Polar')).toEqual({
      id: 'vivillonpolar',
      name: 'Vivillon-Polar',
    })
  })

  it('reads a berry without “Berry”, unless the name means something else', () => {
    expect(champions.item('Sitrus')?.id).toBe('sitrusberry')
    // Showdown's alias for Cobalion, which Champions lacks, so never Coba Berry.
    expect(champions.item('coba')).toBeUndefined()
  })

  it.each(['constructor', 'toString', ''])('knows nothing called “%s”', (name) => {
    expect(champions.species(name)).toBeUndefined()
    expect(champions.move(name)).toBeUndefined()
  })

  it('names a cosmetic form of a species Champions lacks', () => {
    expect(judgeTeam([{ species: 'gastrodoneast' }], 'M-C').problems[0]?.message).toBe(
      "Gastrodon-East isn't allowed in Reg M-C.",
    )
  })
})

describe('The extracted data', () => {
  it('sits beside Showdown’s licence', () => {
    const licence = new URL('../data/showdown/LICENSE', import.meta.url)
    expect(readFileSync(licence, 'utf8')).toContain('The MIT License')
  })
})
