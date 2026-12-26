import { Readable } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { pipedPassword } from '../src/superadmin-password'

const read = (...chunks: string[]) => pipedPassword(Readable.from(chunks))

describe('a Superadmin password piped to the command', () => {
  it('is the one line given, without its line break', async () => {
    expect(await read('correct horse battery\n')).toBe('correct horse battery')
    expect(await read('correct horse battery\r\n')).toBe('correct horse battery')
    expect(await read('correct horse ', 'battery')).toBe('correct horse battery')
  })

  it('keeps the spaces that are part of it', async () => {
    expect(await read('  spaced out  \n')).toBe('  spaced out  ')
  })

  it('keeps a character split across two chunks', async () => {
    const bytes = Buffer.from('pokémon trainer')
    const chunks = [bytes.subarray(0, 4), bytes.subarray(4)]
    expect(await pipedPassword(Readable.from(chunks))).toBe('pokémon trainer')
  })

  it('is refused when nothing is given, saying how to give it', async () => {
    for (const input of [[], ['\n']]) {
      await expect(read(...input)).rejects.toThrow(/in a terminal.*-it/)
    }
  })

  it('is refused when more than one line is given', async () => {
    await expect(read('first password\nsecond password\n')).rejects.toThrow(/one line/)
  })
})
