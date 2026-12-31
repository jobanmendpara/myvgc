import { describe, expect, it } from 'vitest'
import { createTestDb } from './db'

describe('createTestDb', () => {
  it('hands a closed database out again as the migrations left it', async () => {
    const first = await createTestDb()
    const rows = async (table: string) =>
      (await first.client.query(`select * from ${table} order by 1`)).rows
    const regulations = await rows('regulation')
    expect(regulations).not.toHaveLength(0)

    await first.client.exec(`
      insert into "user" (id, name, email) values ('1', 'Ash', 'ash@example.com');
      delete from regulation;
    `)
    await first.client.close()

    const second = await createTestDb()
    expect(second.client).toBe(first.client)
    expect(await rows('regulation')).toEqual(regulations)
    expect(await rows('"user"')).toEqual([])
    await second.client.close()
  })
})
