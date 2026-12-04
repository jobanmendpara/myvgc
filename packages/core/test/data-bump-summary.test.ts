import { describe, expect, it } from 'vitest'
import { type DataFiles, describeBump } from '../scripts/bump-summary.ts'
import type { ExtractedMove, ExtractedSet, ExtractedSpecies } from '../src/showdown-set'

const FROZEN = 'a78551b070769eb22e5261bb220d21153bf5788c'
const FROM = `11111111${'0'.repeat(32)}`
const TO = `22222222${'0'.repeat(32)}`

const incineroar: ExtractedSpecies = {
  name: 'Incineroar',
  num: 727,
  baseSpecies: 'Incineroar',
  abilities: { 0: 'Blaze' },
  baseStats: { hp: 95, atk: 115, def: 90, spa: 80, spd: 90, spe: 60 },
  types: ['Fire', 'Dark'],
  weightkg: 83,
  learnsetId: 'incineroar',
}

const move = (name: string): ExtractedMove => ({
  name,
  type: 'Normal',
  category: 'Physical',
  basePower: 40,
  accuracy: 100,
  pp: 20,
  priority: 0,
  target: 'normal',
  desc: `${name}.`,
  shortDesc: `${name}.`,
})

const set = (): ExtractedSet => ({
  species: { incineroar: structuredClone(incineroar) },
  outside: { species: {}, moves: {}, items: {}, abilities: {} },
  moves: { fakeout: move('Fake Out'), tackle: move('Tackle') },
  items: { leftovers: { name: 'Leftovers', desc: 'Heals.', shortDesc: 'Heals.' } },
  abilities: { blaze: { name: 'Blaze', desc: 'Fire.', shortDesc: 'Fire.' } },
  natures: {},
  types: {},
  learnsets: { incineroar: ['fakeout', 'tackle'] },
  aliases: { incin: 'incineroar' },
})

const data = (commit: string, regmb = set()): DataFiles => ({
  commits: { championsregmb: commit, champions: FROZEN },
  mods: ['champions', 'championsregmb'],
  sets: { championsregmb: regmb, champions: set() },
})

/** The body of a bump from the plain data to the same data with `change` made to M-B’s mod. */
function bodyAfter(change: (set: ExtractedSet) => void) {
  const next = set()
  change(next)
  return describeBump(data(FROM), data(TO, next)).body
}

describe('A Data bump’s pull request', () => {
  it('is titled after the Showdown commit', () => {
    expect(describeBump(data(FROM), data(TO)).title).toBe('Data bump: Showdown 22222222')
  })

  it('links Showdown’s changes since the commit pinned before', () => {
    expect(describeBump(data(FROM), data(TO)).body).toContain(
      `[\`11111111...22222222\`](https://github.com/smogon/pokemon-showdown/compare/${FROM}...${TO})`,
    )
  })

  it('names the species, moves, items and abilities added, changed and removed, by mod', () => {
    const body = bodyAfter((next) => {
      next.species.sneasler = { ...incineroar, name: 'Sneasler', learnsetId: 'incineroar' }
      next.moves.fakeout!.basePower = 50
      next.moves.fakeout!.shortDesc = 'Flinches.'
      delete next.items.leftovers
      next.abilities.intimidate = { name: 'Intimidate', desc: 'Scares.', shortDesc: 'Scares.' }
    })
    expect(body).toContain(
      [
        '### championsregmb',
        '',
        '- Species added (1): Sneasler',
        '- Moves changed (1): Fake Out (basePower, shortDesc)',
        '- Items removed (1): Leftovers',
        '- Abilities added (1): Intimidate',
      ].join('\n'),
    )
    expect(body).not.toContain('### champions\n')
  })

  it('counts a change to what a species learns as a change to the species', () => {
    const body = bodyAfter((next) => {
      next.learnsets.incineroar = ['fakeout']
    })
    expect(body).toContain('- Species changed (1): Incineroar (learnset)')
  })

  it('doesn’t count a learnset listed in another order', () => {
    const body = bodyAfter((next) => {
      next.learnsets.incineroar = ['tackle', 'fakeout']
    })
    expect(body).not.toContain('Species changed')
  })

  it('names what else changed when no species, move, item or ability did', () => {
    const body = bodyAfter((next) => {
      next.aliases.cat = 'incineroar'
    })
    expect(body).toContain(
      '### championsregmb\n\n- No species, moves, items or abilities changed.\n- Also changed: aliases',
    )
  })

  it('cuts a long list short, so the description fits GitHub’s limit', () => {
    const body = bodyAfter((next) => {
      for (let i = 0; i < 60; i++) next.moves[`move${i}`] = move(`Move ${i}`)
    })
    expect(body).toMatch(/- Moves added \(60\): Move 0, Move 1, .*Move 39, and 20 more$/m)
  })

  it('points out a Champions mod Showdown has gained', () => {
    const after = data(TO)
    after.mods = ['champions', 'championsregmb', 'championsregmc']
    expect(describeBump(data(FROM), after).body).toContain(
      'New Champions mod on Showdown: `championsregmc`',
    )
  })

  it('lists everything in a mod extracted for the first time as added', () => {
    const before = data(FROM)
    delete before.sets.championsregmb
    expect(describeBump(before, data(TO)).body).toContain('- Species added (1): Incineroar')
  })
})
