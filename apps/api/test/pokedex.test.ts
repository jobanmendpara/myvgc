import { gunzipSync } from 'node:zlib'
import { championsPokedex } from '@myvgc/core'
import { afterEach, describe, expect, it } from 'vitest'
import { type TestApp, createTestApp, get, signUp } from './app'

describe('GET /api/pokedex', () => {
  let t: TestApp
  afterEach(async () => {
    await t?.client.close()
  })

  it('returns the Pokédex’s details, gzipped, keyed by Showdown ID', async () => {
    t = await createTestApp()
    const { cookie } = await signUp(t.app, 'ash@example.com')
    const res = await t.app.request('/api/pokedex', {
      headers: { cookie, 'accept-encoding': 'gzip' },
    })

    expect(res.status).toBe(200)
    expect(res.headers.get('content-encoding')).toBe('gzip')
    const body = JSON.parse(gunzipSync(Buffer.from(await res.arrayBuffer())).toString('utf8'))
    expect(Object.keys(body).sort()).toEqual([
      'abilities',
      'items',
      'learnsets',
      'moves',
      'species',
    ])
    expect(body.moves.protect).toMatchObject({ category: 'Status', pp: 8, priority: 4 })
    expect(body.moves.ironhead.pp).toBe(16)
    expect(body.species.incineroar).toMatchObject({ weightkg: 83, hiddenAbility: 'intimidate' })
    expect(body.items.charizarditex.megas).toEqual(['charizardmegax'])
    expect(body.abilities.runaway.shortDesc).toBe('This Pokemon can’t be trapped.')
    expect(Object.keys(body.species)).toEqual(Object.keys(championsPokedex().species))
  })

  it('needs a session', async () => {
    t = await createTestApp()
    expect((await get(t.app, '/api/pokedex')).status).toBe(401)
  })
})
