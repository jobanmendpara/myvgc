import { describe, expect, it } from 'vitest'
import corePackage from '../package.json' with { type: 'json' }
import { DATA_VERSION, makeDataVersion, shortHash } from '../src/schema'

describe('The data version', () => {
  it('names the pinned @pkmn versions', () => {
    expect(DATA_VERSION.split('+').slice(0, 2)).toEqual([
      corePackage.dependencies['@pkmn/dex'],
      corePackage.dependencies['@pkmn/mods'],
    ])
  })

  it('changes when the Balance corrections change', () => {
    const before = makeDataVersion(['0.10.13'], shortHash('{"moves":{}}'))
    const after = makeDataVersion(['0.10.13'], shortHash('{"moves":{"protect":{"pp":8}}}'))
    expect(before).not.toBe(after)
    expect(after).toMatch(/^0\.10\.13\+[0-9a-f]{8}$/)
  })

  it('is just the versions while there are no Balance corrections', () => {
    expect(makeDataVersion(['0.10.13', '0.10.13'], '')).toBe('0.10.13+0.10.13')
  })
})

describe('A short hash', () => {
  it('is the same for the same text', () => {
    expect(shortHash('Protect')).toBe(shortHash('Protect'))
    expect(shortHash('')).toBe('811c9dc5')
  })
})
