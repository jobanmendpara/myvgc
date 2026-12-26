import { describe, expect, it } from 'vitest'
import { loadConfig, teamReaderModel } from '../src/config'

const valid = {
  DATABASE_URL: 'postgres://myvgc:pw@db:5432/myvgc',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  APP_URL: 'http://localhost:3000',
}

describe('loadConfig', () => {
  it('fills in defaults', () => {
    expect(loadConfig(valid)).toMatchObject({ PORT: 3000, ALLOW_SIGNUPS: true })
  })

  it('has no release version unless the image sets one, blank counting as unset', () => {
    for (const env of [valid, { ...valid, MYVGC_RELEASE_VERSION: ' ' }]) {
      expect(loadConfig(env).MYVGC_RELEASE_VERSION).toBeUndefined()
    }
    expect(loadConfig({ ...valid, MYVGC_RELEASE_VERSION: '0.3.1' }).MYVGC_RELEASE_VERSION).toBe(
      '0.3.1',
    )
  })

  it('has no Environment name unless one is set, blank counting as unset', () => {
    for (const env of [valid, { ...valid, MYVGC_ENVIRONMENT: ' ' }]) {
      expect(loadConfig(env).MYVGC_ENVIRONMENT).toBeUndefined()
    }
    expect(loadConfig({ ...valid, MYVGC_ENVIRONMENT: ' UAT ' }).MYVGC_ENVIRONMENT).toBe('UAT')
  })

  it('ignores MYVGC_VERSION, which `.env` uses to pick the image to pull', () => {
    expect(loadConfig({ ...valid, MYVGC_VERSION: 'latest' }).MYVGC_RELEASE_VERSION).toBeUndefined()
  })

  it.each([
    ['false', false],
    ['FALSE', false],
    ['0', false],
    ['true', true],
    ['1', true],
  ])('reads ALLOW_SIGNUPS=%s', (value, expected) => {
    expect(loadConfig({ ...valid, ALLOW_SIGNUPS: value }).ALLOW_SIGNUPS).toBe(expected)
  })

  it('rejects an ALLOW_SIGNUPS it cannot read', () => {
    expect(() => loadConfig({ ...valid, ALLOW_SIGNUPS: 'nope' })).toThrow(/ALLOW_SIGNUPS/)
  })

  it.each([
    ['the example value', 'change-me', /replace the example value/],
    ['a short secret', 'short', /at least 32 characters/],
  ])('rejects %s for BETTER_AUTH_SECRET', (_, secret, message) => {
    expect(() => loadConfig({ ...valid, BETTER_AUTH_SECRET: secret })).toThrow(message)
  })

  it('leaves image reading off with no key, and treats blank values as unset', () => {
    const blank = {
      ...valid,
      ANTHROPIC_API_KEY: ' ',
      TEAM_READER_MODEL: '',
      TEAM_READER_DAILY_LIMIT: '',
    }
    for (const env of [valid, blank]) {
      const config = loadConfig(env)
      expect(config.ANTHROPIC_API_KEY).toBeUndefined()
      expect(config.TEAM_READER_MODEL).toBe('claude-haiku-5-5')
      expect(config.TEAM_READER_DAILY_LIMIT).toBeUndefined()
    }
  })

  it('reads the image reader settings', () => {
    expect(
      loadConfig({
        ...valid,
        ANTHROPIC_API_KEY: 'sk-ant-test',
        TEAM_READER_MODEL: 'claude-opus-5-5',
        TEAM_READER_DAILY_LIMIT: '20',
      }),
    ).toMatchObject({
      ANTHROPIC_API_KEY: 'sk-ant-test',
      TEAM_READER_MODEL: 'claude-opus-5-5',
      TEAM_READER_DAILY_LIMIT: 20,
    })
  })

  it.each(['0', '2.5', 'lots'])('rejects TEAM_READER_DAILY_LIMIT=%s', (limit) => {
    expect(() => loadConfig({ ...valid, TEAM_READER_DAILY_LIMIT: limit })).toThrow(
      /TEAM_READER_DAILY_LIMIT/,
    )
  })

  it('rejects an APP_URL that is not a URL', () => {
    expect(() => loadConfig({ ...valid, APP_URL: 'localhost' })).toThrow(/APP_URL/)
  })
})

describe('teamReaderModel', () => {
  it.each([
    ['unset', undefined, 'claude-haiku-5-5'],
    ['blank', '  ', 'claude-haiku-5-5'],
    ['set', ' claude-opus-5-5 ', 'claude-opus-5-5'],
  ])('picks the same model as loadConfig when TEAM_READER_MODEL is %s', (_, value, expected) => {
    const env = { ...valid, TEAM_READER_MODEL: value }
    expect(teamReaderModel(env)).toBe(expected)
    expect(loadConfig(env).TEAM_READER_MODEL).toBe(expected)
  })

  it('needs only TEAM_READER_MODEL, not the rest of the configuration', () => {
    expect(teamReaderModel({})).toBe('claude-haiku-5-5')
    expect(teamReaderModel({ TEAM_READER_MODEL: 'claude-sonnet-5-5' })).toBe('claude-sonnet-5-5')
  })
})
