import { gunzipSync } from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { type TestApp, createTestApp, json, post, put, signUp } from './app'

describe('API response compression', () => {
  let t: TestApp
  afterEach(async () => {
    await t?.client.close()
  })

  const names = (cookie: string, acceptEncoding?: string) =>
    t.app.request('/api/names', {
      headers: { cookie, ...(acceptEncoding ? { 'accept-encoding': acceptEncoding } : {}) },
    })

  it('sends a gzip body when the client accepts gzip', async () => {
    t = await createTestApp()
    const { cookie } = await signUp(t.app, 'ash@example.com')
    const res = await names(cookie, 'gzip, deflate, br')

    expect(res.status).toBe(200)
    expect(res.headers.get('content-encoding')).toBe('gzip')
    expect(res.headers.get('vary')).toMatch(/accept-encoding/i)
    const body = JSON.parse(gunzipSync(Buffer.from(await res.arrayBuffer())).toString('utf8'))
    expect(body.species.floetteeternal).toBe('Floette-Eternal')
  })

  it('sends the plain body when the client asks for no encoding', async () => {
    t = await createTestApp()
    const { cookie } = await signUp(t.app, 'ash@example.com')
    const res = await names(cookie, 'identity')

    expect(res.status).toBe(200)
    expect(res.headers.get('content-encoding')).toBeNull()
    const body = JSON.parse(await res.text())
    expect(body.species.floetteeternal).toBe('Floette-Eternal')
  })

  it('sends a downloaded Teamsheet as it is, even when the client accepts gzip', async () => {
    t = await createTestApp()
    const { cookie } = await signUp(t.app, 'ash@example.com')
    const tournament = { name: 'Lille Regional', startDate: '2026-03-14', eventTier: 'regional' }
    const { id } = await json(await post(t.app, '/api/tournaments', tournament, cookie))
    const { team } = await json(
      await post(
        t.app,
        '/api/teams',
        { name: 'Fairy rain', regulation: 'M-C', paste: 'Incineroar\n- Fake Out' },
        cookie,
      ),
    )
    await put(t.app, `/api/tournaments/${id}/team`, { teamId: team.id }, cookie)

    const res = await t.app.request(`/api/tournaments/${id}/team/teamsheet`, {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        cookie,
        'content-type': 'application/json',
        'accept-encoding': 'gzip',
      },
      body: JSON.stringify({
        playerName: '',
        trainerName: '',
        switchProfileName: '',
        playerId: '',
        supportId: '',
        ageDivision: 'Masters',
        dateOfBirth: null,
      }),
    })

    expect(res.status).toBe(200)
    expect(res.headers.get('content-encoding')).toBeNull()
    expect(
      Buffer.from(await res.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-')
  })
})
