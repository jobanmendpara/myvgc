import { describe, expect, it } from 'vitest'
import { pictureGaps, pictureGapsReport } from '../src'

// Made-up data and tables: whether today's tables cover today's data is the scheduled check's
// question (ADR 42), not a test's, so a Data bump never fails here.
const names = {
  species: { garchomp: 'Garchomp', syclant: 'Syclant' },
  items: { leftovers: 'Leftovers', masterball: 'Master Ball' },
}
const covered = {
  sprites: { garchomp: '445.png', syclant: '1.png' },
  itemIcons: { leftovers: 'leftovers.png', masterball: 'master-ball.png' },
}

describe('pictureGaps', () => {
  it('finds nothing when every species and held item has a row, and every row an owner', () => {
    expect(pictureGaps(names, covered)).toEqual({
      speciesWithoutSprite: [],
      itemsWithoutIcon: [],
      spriteRowsOutsideChampions: [],
      itemIconRowsOutsideChampions: [],
    })
  })

  it('names each species or form with no Sprite and each held item with no Item icon', () => {
    const gaps = pictureGaps(names, {
      sprites: { garchomp: '445.png' },
      itemIcons: { leftovers: 'leftovers.png' },
    })
    expect(gaps.speciesWithoutSprite).toEqual([{ id: 'syclant', name: 'Syclant' }])
    expect(gaps.itemsWithoutIcon).toEqual([{ id: 'masterball', name: 'Master Ball' }])
  })

  it('lists each row for something no longer in Champions', () => {
    const gaps = pictureGaps(
      { species: { garchomp: 'Garchomp' }, items: { leftovers: 'Leftovers' } },
      covered,
    )
    expect(gaps.spriteRowsOutsideChampions).toEqual(['syclant'])
    expect(gaps.itemIconRowsOutsideChampions).toEqual(['masterball'])
  })
})

describe('pictureGapsReport', () => {
  it('is empty when there is nothing to report', () => {
    expect(pictureGapsReport(pictureGaps(names, covered))).toBe('')
  })

  it('lists each gap under its own heading, with the Showdown ID', () => {
    const report = pictureGapsReport({
      speciesWithoutSprite: [{ id: 'syclant', name: 'Syclant' }],
      itemsWithoutIcon: [{ id: 'masterball', name: 'Master Ball' }],
      spriteRowsOutsideChampions: ['missingno'],
      itemIconRowsOutsideChampions: ['oranberry'],
    })
    expect(report).toBe(
      [
        '### Species and forms with no Sprite',
        '',
        '- Syclant (`syclant`)',
        '',
        '### Held items with no Item icon',
        '',
        '- Master Ball (`masterball`)',
        '',
        '### Sprite rows for no species or form in Champions',
        '',
        '- `missingno`',
        '',
        '### Item icon rows for no held item in Champions',
        '',
        '- `oranberry`',
      ].join('\n'),
    )
  })

  it('leaves out the headings with nothing under them', () => {
    const report = pictureGapsReport(
      pictureGaps(names, { ...covered, sprites: { garchomp: '445.png' } }),
    )
    expect(report).toBe('### Species and forms with no Sprite\n\n- Syclant (`syclant`)')
  })
})
