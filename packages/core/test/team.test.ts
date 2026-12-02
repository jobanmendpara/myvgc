import { describe, expect, it } from 'vitest'
import {
  BLANK_TEAM_FIELDS,
  MAX_REPLICA_TEAM_ID_LENGTH,
  nameBuild,
  newTeamSchema,
  pickTeamFields,
  teamSchema,
} from '../src'

describe('newTeamSchema', () => {
  it('leaves the Regulation to the API, and defaults the notes and Replica Team ID to empty', () => {
    expect(newTeamSchema.parse({ name: ' Sun ', paste: 'Incineroar' })).toEqual({
      name: 'Sun',
      paste: 'Incineroar',
      notes: '',
      replicaTeamId: '',
    })
  })

  it.each([
    [{ name: '   ', paste: 'x' }, 'Give the Team a name.'],
    [{ name: 'a'.repeat(101), paste: 'x' }, 'Team names can be at most 100 characters.'],
    [{ name: 'Sun', paste: 'x'.repeat(10_001) }, 'Pastes can be at most 10000 characters.'],
  ])('rejects %j', (input, message) => {
    const result = newTeamSchema.safeParse(input)
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe(message)
  })

  it('checks only a Regulation name’s shape, leaving the calendar to the API', () => {
    expect(
      newTeamSchema.safeParse({ name: 'Sun', regulation: ' H ', paste: 'x' }).data,
    ).toMatchObject({ regulation: 'H' })
    expect(
      newTeamSchema.safeParse({ name: 'Sun', regulation: ' ', paste: 'x' }).error?.issues[0]
        ?.message,
    ).toBe('Choose a Regulation.')
    expect(
      newTeamSchema.safeParse({ name: 'Sun', regulation: 'x'.repeat(41), paste: 'x' }).success,
    ).toBe(false)
  })
})

describe('newTeamSchema, either way in', () => {
  const pokemon = [
    {
      species: 'incineroar',
      moves: [],
      statPoints: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    },
  ]

  it('accepts Pokémon builds in place of a paste', () => {
    expect(newTeamSchema.parse({ name: 'Sun', pokemon }).pokemon).toEqual(pokemon)
  })

  it.each([
    ['neither', { name: 'Sun' }],
    ['both', { name: 'Sun', paste: 'Incineroar', pokemon }],
  ])('rejects %s', (_, input) => {
    expect(newTeamSchema.safeParse(input).error?.issues[0]?.message).toBe(
      'Send either a paste or Pokémon builds.',
    )
  })
})

const pokemon = [
  {
    species: 'incineroar',
    moves: [],
    statPoints: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  },
]
const whole = { name: 'Sun', regulation: 'M-B', notes: '', replicaTeamId: '', pokemon }

describe('teamSchema', () => {
  it('takes the whole Team', () => {
    expect(
      teamSchema.parse({
        name: ' Sun ',
        regulation: 'M-B',
        notes: 'Lead',
        replicaTeamId: '9TCG84KWXK',
        pokemon,
      }),
    ).toEqual({
      name: 'Sun',
      regulation: 'M-B',
      notes: 'Lead',
      replicaTeamId: '9TCG84KWXK',
      pokemon,
    })
  })

  it.each(['name', 'regulation', 'notes', 'replicaTeamId', 'pokemon'])('needs %s', (field) => {
    const input = Object.fromEntries(Object.entries(whole).filter(([key]) => key !== field))
    expect(teamSchema.safeParse(input).error?.issues[0]?.path).toEqual([field])
  })
})

describe('pickTeamFields', () => {
  const team = teamSchema.parse(whole)

  it("copies a Team's own fields from a record and leaves the rest, Pokémon builds included", () => {
    const record = { ...team, id: 'team-1', ownerId: 'user-1', createdAt: new Date() }
    expect(pickTeamFields(record)).toEqual({
      name: 'Sun',
      regulation: 'M-B',
      notes: '',
      replicaTeamId: '',
    })
  })

  it('covers every field of the whole Team but its Pokémon builds', () => {
    const fields = Object.keys(teamSchema.shape).filter((field) => field !== 'pokemon')
    expect(Object.keys(pickTeamFields(team)).sort()).toEqual(fields.sort())
    // A new Team's Regulation is the current one, which isn't blank.
    expect(Object.keys(BLANK_TEAM_FIELDS).sort()).toEqual(
      fields.filter((field) => field !== 'regulation').sort(),
    )
  })
})

describe('Replica Team ID', () => {
  const withId = (replicaTeamId: string) => teamSchema.safeParse({ ...whole, replicaTeamId })

  it.each([
    ['9TCG84KWXK', '9TCG84KWXK'],
    [' 9tcg84kwxk ', '9TCG84KWXK'],
    ['9TCG 84KW XK', '9TCG84KWXK'],
    ['9TCG-84KW-XK', '9TCG84KWXK'],
    ['', ''],
    ['   ', ''],
  ])('reads %j as %j', (input, stored) => {
    expect(withId(input).data?.replicaTeamId).toBe(stored)
  })

  it.each(['9TCG_84KWXK', '9TCG84KWX!', 'A'.repeat(MAX_REPLICA_TEAM_ID_LENGTH + 1)])(
    'rejects %j',
    (input) => {
      const result = withId(input)
      expect(result.error?.issues[0]?.path).toEqual(['replicaTeamId'])
      expect(result.error?.issues[0]?.message).toMatch(/Replica Team ID/)
    },
  )

  it('is kept on a Team made from a paste', () => {
    expect(
      newTeamSchema.parse({ name: 'Sun', paste: 'Incineroar', replicaTeamId: '9tcg84kwxk' })
        .replicaTeamId,
    ).toBe('9TCG84KWXK')
  })
})

describe('nameBuild', () => {
  it('adds display names for every stored ID', () => {
    const named = nameBuild({
      species: 'floetteeternal',
      item: 'floettite',
      ability: 'flowerveil',
      nature: 'timid',
      moves: ['moonblast', 'lightofruin'],
      statPoints: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    })
    expect(named.names).toEqual({
      species: 'Floette-Eternal',
      item: 'Floettite',
      ability: 'Flower Veil',
      nature: 'Timid',
      moves: ['Moonblast', 'Light of Ruin'],
    })
  })

  it('leaves out names for fields the build does not have', () => {
    const named = nameBuild({
      species: 'pikachu',
      moves: [],
      statPoints: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    })
    expect(named.names).toEqual({ species: 'Pikachu', moves: [] })
  })
})
