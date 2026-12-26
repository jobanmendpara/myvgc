import { healthSchema } from '@myvgc/core/schema'
import { afterEach, describe, expect, it } from 'vitest'
import { createTestApp } from './app'

describe('GET /api/health', () => {
  let closeDb: (() => Promise<void>) | undefined
  afterEach(async () => {
    await closeDb?.()
    closeDb = undefined
  })

  it('reports ok with the Release version, with no session, when the database answers', async () => {
    const { app, client } = await createTestApp({ releaseVersion: '0.3.8' })
    closeDb = () => client.close()
    const res = await app.request('/api/health')

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ status: 'ok', version: '0.3.8', environment: null })
    expect(healthSchema.parse(body)).toEqual(body)
  })

  it.each([
    ['left out', undefined],
    ['null', null],
  ])('has a null version on a build with no release tag (%s)', async (_how, releaseVersion) => {
    const { app, client } = await createTestApp({ releaseVersion })
    closeDb = () => client.close()
    const res = await app.request('/api/health')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok', version: null, environment: null })
  })

  it('reports an error, still with the Release version, when the database does not answer', async () => {
    const { app, client } = await createTestApp({ releaseVersion: '0.3.8' })
    await client.close()
    const res = await app.request('/api/health')

    expect(res.status).toBe(503)
    const body = await res.json()
    expect(body).toEqual({ status: 'error', version: '0.3.8', environment: null })
    expect(healthSchema.parse(body)).toEqual(body)
  })

  it('names the Environment, also when the database does not answer', async () => {
    const { app, client } = await createTestApp({ environment: 'UAT' })
    closeDb = () => client.close()
    const up = await app.request('/api/health')
    expect(healthSchema.parse(await up.json())).toMatchObject({ environment: 'UAT' })

    await client.close()
    closeDb = undefined
    const down = await app.request('/api/health')
    expect(down.status).toBe(503)
    expect(await down.json()).toMatchObject({ environment: 'UAT' })
  })
})
