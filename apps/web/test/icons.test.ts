import { describe, expect, it } from 'vitest'
import {
  buildCardPageOf,
  detailsStyleOf,
  itemIconUrl,
  parseDetailsStyles,
  moveLayoutOf,
  parseMoveLayouts,
  parseTypeIconStyles,
  typeIconStyleOf,
  typeIconUrl,
} from '../app/lib/icons'

describe('Pages with Pokémon build cards', () => {
  it('gives Teams, Opponents and Tournaments each their own settings, by the first part of the path', () => {
    expect(buildCardPageOf('/teams/abc/edit')).toBe('teams')
    expect(buildCardPageOf('/opponents')).toBe('opponents')
    expect(buildCardPageOf('/tournaments/x/rounds/y')).toBe('tournaments')
  })

  it('has none on Statistics or pages without build cards', () => {
    for (const path of ['/statistics', '/settings', '/', '/dashboard'])
      expect(buildCardPageOf(path)).toBeUndefined()
  })
})

describe('Type icon styles kept on the device', () => {
  it('reads each stored page style', () => {
    const styles = parseTypeIconStyles('{"teams":"badges","tournaments":"labelled"}')
    expect(typeIconStyleOf(styles, 'teams')).toBe('badges')
    expect(typeIconStyleOf(styles, 'tournaments')).toBe('labelled')
  })

  it('shows Compact on a page with no stored style, or without build cards', () => {
    const styles = parseTypeIconStyles('{"teams":"badges"}')
    expect(typeIconStyleOf(styles, 'opponents')).toBe('compact')
    expect(typeIconStyleOf(styles, undefined)).toBe('compact')
  })

  it('falls back to Compact when storage is empty or unreadable', () => {
    for (const stored of [null, '', 'not json', '[]', 'null', '"teams"', '42'])
      expect(typeIconStyleOf(parseTypeIconStyles(stored), 'teams')).toBe('compact')
  })

  it('drops unknown pages and unknown styles', () => {
    expect(
      parseTypeIconStyles('{"teams":"huge","statistics":"badges","opponents":"labelled"}'),
    ).toEqual({ opponents: 'labelled' })
  })
})

describe('Move layouts kept on the device', () => {
  it('reads each stored page layout', () => {
    expect(moveLayoutOf(parseMoveLayouts('{"opponents":"two-columns"}'), 'opponents')).toBe(
      'two-columns',
    )
  })

  it('shows One column on a page with no stored layout, or without build cards', () => {
    const layouts = parseMoveLayouts('{"teams":"two-columns"}')
    expect(moveLayoutOf(layouts, 'tournaments')).toBe('one-column')
    expect(moveLayoutOf(layouts, undefined)).toBe('one-column')
  })

  it('falls back to One column when storage is empty or unreadable', () => {
    for (const stored of [null, '', 'not json', '[]', 'null', '"teams"', '42'])
      expect(moveLayoutOf(parseMoveLayouts(stored), 'teams')).toBe('one-column')
  })

  it('drops unknown pages and unknown layouts', () => {
    expect(
      parseMoveLayouts('{"teams":"grid","statistics":"two-columns","tournaments":"one-column"}'),
    ).toEqual({
      tournaments: 'one-column',
    })
  })
})

describe('Details styles kept on the device', () => {
  it('reads each stored page style', () => {
    const styles = parseDetailsStyles('{"teams":"full-card","opponents":"inline"}')
    expect(detailsStyleOf(styles, 'teams')).toBe('full-card')
    expect(detailsStyleOf(styles, 'opponents')).toBe('inline')
  })

  it('shows Short card on a page with no stored style, or without Display options', () => {
    const styles = parseDetailsStyles('{"teams":"inline"}')
    expect(detailsStyleOf(styles, 'tournaments')).toBe('short-card')
    expect(detailsStyleOf(styles, buildCardPageOf('/pokedex/moves/fakeout'))).toBe('short-card')
  })

  it('falls back to Short card when storage is empty or unreadable', () => {
    for (const stored of [null, '', 'not json', '[]', 'null', '"teams"', '42'])
      expect(detailsStyleOf(parseDetailsStyles(stored), 'teams')).toBe('short-card')
  })

  it('drops unknown pages and unknown styles', () => {
    expect(
      parseDetailsStyles('{"teams":"popover","pokedex":"inline","tournaments":"full-card"}'),
    ).toEqual({ tournaments: 'full-card' })
  })
})

describe('Item icon files', () => {
  it("serves an item's Item icon from its Showdown ID", () => {
    expect(itemIconUrl('choicescarf')).toBe('/item-icons/choicescarf.webp')
  })
})

describe('Type icon files', () => {
  it("serves a type's Type icon from its Showdown ID", () => {
    expect(typeIconUrl('fire')).toBe('/type-icons/fire.webp')
  })
})
