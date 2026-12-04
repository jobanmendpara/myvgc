import { describe, expect, it } from 'vitest'
import commits from '../data/showdown/commits.json' with { type: 'json' }
import { BALANCE_CORRECTIONS } from '../src'
import { dataVersionWith, makeDataVersion, shortHash, showdownCommits } from '../src/data-version'
import { DATA_VERSION } from '../src/schema'

describe('The data version', () => {
  it('names the Showdown commit the data was extracted from', () => {
    expect(DATA_VERSION.split('+')[0]).toBe(commits.champions.slice(0, 8))
    expect(dataVersionWith([])).toBe(showdownCommits(commits).join('+'))
  })

  it('names a frozen mod’s commit and the others’ once they differ', () => {
    const byMod = {
      championsregmb: `dd7a835c${'0'.repeat(32)}`,
      champions: `a78551b0${'0'.repeat(32)}`,
    }
    expect(showdownCommits(byMod)).toEqual(['a78551b0', 'dd7a835c'])
  })

  it('changes when the Balance corrections change', () => {
    const before = makeDataVersion(['a78551b0'], shortHash('{"moves":{}}'))
    const after = makeDataVersion(['a78551b0'], shortHash('{"moves":{"protect":{"pp":8}}}'))
    expect(before).not.toBe(after)
    expect(after).toMatch(/^a78551b0\+[0-9a-f]{8}$/)
  })

  it('is just the commits while there are no Balance corrections', () => {
    expect(makeDataVersion(['a78551b0', 'dd7a835c'], '')).toBe('a78551b0+dd7a835c')
  })

  it('changes when a Balance correction is added to the table, and again when it changes', () => {
    const correction = { move: 'rockslide', field: 'chance', from: 30, to: 20 } as const
    const versions = [
      dataVersionWith([]),
      dataVersionWith([correction]),
      dataVersionWith([{ ...correction, to: 25 }]),
    ]
    expect(new Set(versions).size).toBe(3)
    expect(versions[1]).toMatch(/\+[0-9a-f]{8}$/)
  })

  it('is this build’s pinned versions and its Balance corrections', () => {
    expect(DATA_VERSION).toBe(dataVersionWith(BALANCE_CORRECTIONS))
  })
})

describe('A short hash', () => {
  it('is the same for the same text', () => {
    expect(shortHash('Protect')).toBe(shortHash('Protect'))
    expect(shortHash('')).toBe('811c9dc5')
  })
})
