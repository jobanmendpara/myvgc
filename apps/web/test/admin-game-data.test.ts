import type { GameDataView } from '@myvgc/core/schema'
import { describe, expect, it } from 'vitest'
import {
  correctionFieldLabel,
  correctionGroups,
  gameDataRows,
  versionLabel,
} from '../app/lib/admin-game-data'

const sha = (letter: string) => letter.repeat(40)
const commit = (letter: string, date: string) => ({
  sha: sha(letter),
  shortSha: sha(letter).slice(0, 8),
  date,
  url: `https://github.com/smogon/pokemon-showdown/commit/${sha(letter)}`,
})

const view: GameDataView = {
  myvgcVersion: '0.3.1',
  dataVersion: 'dddddddd+1a2b3c4d',
  regulations: [
    { regulation: 'M-D', commit: commit('d', '2026-12-10'), frozen: false },
    { regulation: 'M-C', commit: commit('a', '2026-11-09'), frozen: true },
    { regulation: 'M-A', commit: null, frozen: false },
  ],
  commits: [
    { ...commit('d', '2026-12-10'), frozen: false, regulations: ['M-D'] },
    { ...commit('a', '2026-11-09'), frozen: true, regulations: ['M-C'] },
    { ...commit('c', '2026-10-01'), frozen: true, regulations: [] },
  ],
  balanceCorrections: [
    { kind: 'species', name: 'Garchomp', field: 'atk', secondary: null, from: 130, to: 120 },
    { kind: 'move', name: 'Moonblast', field: 'power', secondary: null, from: 95, to: 90 },
    { kind: 'species', name: 'Urshifu', field: 'spe', secondary: null, from: 97, to: 92 },
  ],
}

describe("the Admin page's Game data", () => {
  it('shows the release version, or "Unreleased build" on a build with no release tag', () => {
    expect(versionLabel('0.3.1')).toBe('0.3.1')
    expect(versionLabel(null)).toBe('Unreleased build')
  })

  it('lists every Regulation newest first, with its commit and the day it was committed, and none for a Regulation without rules', () => {
    const { regulations } = gameDataRows(view)
    expect(regulations.map((row) => row.regulation)).toEqual(['M-D', 'M-C', 'M-A'])
    expect(regulations[0]).toMatchObject({ frozen: false })
    expect(regulations[0]!.commit).toMatchObject({ shortSha: 'dddddddd', dateLabel: '10 Dec 2026' })
    expect(regulations[1]).toMatchObject({ frozen: true })
    expect(regulations[1]!.commit?.dateLabel).toBe('9 Nov 2026')
    expect(regulations[2]).toMatchObject({ commit: null })
  })

  it('still lists a commit that serves no Regulation', () => {
    const { otherCommits } = gameDataRows(view)
    expect(otherCommits.map((c) => c.shortSha)).toEqual(['cccccccc'])
    expect(otherCommits[0]).toMatchObject({
      dateLabel: '1 Oct 2026',
      url: `https://github.com/smogon/pokemon-showdown/commit/${sha('c')}`,
    })
  })

  it('has no other commits when every commit serves a Regulation', () => {
    const served = { ...view, commits: view.commits.slice(0, 2) }
    expect(gameDataRows(served).otherCommits).toEqual([])
  })
})

describe('the Balance corrections', () => {
  it('groups them under Pokémon and Moves, in the order the API gave them', () => {
    const groups = correctionGroups(view.balanceCorrections)
    expect(groups.map((group) => group.title)).toEqual(['Pokémon', 'Moves'])
    expect(groups[0]!.items.map((item) => item.name)).toEqual(['Garchomp', 'Urshifu'])
    expect(groups[1]!.items.map((item) => item.name)).toEqual(['Moonblast'])
    expect(groups[0]!.items[0]).toMatchObject({ field: 'Attack', from: 130, to: 120 })
  })

  it('has no groups when there are none, so the page says "None"', () => {
    expect(correctionGroups([])).toEqual([])
  })

  it('leaves out a group with no corrections', () => {
    const moves = view.balanceCorrections.filter((correction) => correction.kind === 'move')
    expect(correctionGroups(moves).map((group) => group.title)).toEqual(['Moves'])
  })

  it('names a stat or move field in words, and which effect a chance is for', () => {
    expect(correctionFieldLabel('hp', null)).toBe('HP')
    expect(correctionFieldLabel('spa', null)).toBe('Sp. Atk')
    expect(correctionFieldLabel('spe', null)).toBe('Speed')
    expect(correctionFieldLabel('pp', null)).toBe('PP')
    expect(correctionFieldLabel('chance', null)).toBe('Effect chance')
    expect(correctionFieldLabel('chance', 1)).toBe('Effect chance (effect 2)')
    expect(correctionFieldLabel('mystery', null)).toBe('mystery')
  })
})
