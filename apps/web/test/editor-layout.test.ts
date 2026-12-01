import { describe, expect, it } from 'vitest'
import { parseEditorLayout } from '../app/lib/editor-layout'

describe('The Editor layout kept on the device', () => {
  it('reads each stored Editor layout', () => {
    expect(parseEditorLayout('whole-form')).toBe('whole-form')
    expect(parseEditorLayout('slot-rail')).toBe('slot-rail')
    expect(parseEditorLayout('slot-strip')).toBe('slot-strip')
  })

  it('starts as Whole form', () => {
    expect(parseEditorLayout(null)).toBe('whole-form')
  })

  it('falls back to Whole form for anything it does not know', () => {
    for (const stored of ['', 'Slot rail', 'rail', '{"teams":"slot-rail"}'])
      expect(parseEditorLayout(stored)).toBe('whole-form')
  })
})
