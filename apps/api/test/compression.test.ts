import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { APP_URL, type TestApp, createTestApp, json, post, signUp } from './app'

const TEAMSHEET = new URL(
  '../../../packages/core/test/fixtures/teamsheet-gg-filled.pdf',
  import.meta.url,
)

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

  it('sends a Teamsheet attachment as stored, even when the client accepts gzip', async () => {
    t = await createTestApp()
    const { cookie } = await signUp(t.app, 'ash@example.com')
    const tournament = { name: 'Lille Regional', startDate: '2026-03-14', eventTier: 'regional' }
    const { id } = await json(await post(t.app, '/api/tournaments', tournament, cookie))
    const sent = await readFile(TEAMSHEET)
    const form = new FormData()
    form.append('file', new Blob([sent], { type: 'application/pdf' }), 'teamsheet.pdf')
    const path = `/api/tournaments/${id}/teamsheet`
    const upload = await t.app.request(path, {
      method: 'PUT',
      headers: { origin: APP_URL, cookie },
      body: form,
    })
    expect(upload.status).toBe(200)

    const res = await t.app.request(path, { headers: { cookie, 'accept-encoding': 'gzip' } })

    expect(res.status).toBe(200)
    expect(res.headers.get('content-encoding')).toBeNull()
    expect(Buffer.from(await res.arrayBuffer()).equals(sent)).toBe(true)
  })
})
