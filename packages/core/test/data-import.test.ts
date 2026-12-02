import { describe, expect, it } from 'vitest'
import { calendar } from './calendar-fixture'
import { checkDataExport, importedPlayerDetails, playerDetailsSchema, readDataExport } from '../src'
import { current, ids, pokemon, versionOne } from './data-export-file'

const noAccount = { opponentIds: new Set<string>(), today: '2026-11-11' }

/** Reads a file that must parse, then checks it. */
function check(file: unknown, account = noAccount) {
  const read = readDataExport(file, calendar)
  if (!read.ok) throw new Error(`should read: ${JSON.stringify(read.issues)}`)
  return checkDataExport(read.file, account)
}

const otherId = '00000000-0000-4000-8000-0000000000ff'

describe('Checking a Data export before it is imported', () => {
  it('finds nothing wrong with a file whose records all hold together', () => {
    expect(check(versionOne())).toEqual([])
    expect(check(current())).toEqual([])
  })

  it('refuses a Date of Birth in the future, as Settings does', () => {
    const file = current()
    file.playerDetails.dateOfBirth = '2026-11-12'
    expect(check(file)).toEqual([
      {
        path: ['playerDetails', 'dateOfBirth'],
        record: 'Player details',
        message: "A Date of Birth can't be in the future.",
      },
    ])
  })

  it('refuses names the install doesn’t know in an Opponent’s Team', () => {
    const file = current()
    file.tournaments[0]!.opponentTeams[0]!.pokemon = [{ ...pokemon[0]!, ability: 'notanability' }]
    expect(check(file)).toEqual([
      expect.objectContaining({
        path: ['tournaments', 0, 'opponentTeams', 0, 'pokemon', 0, 'ability'],
        record: 'Tournament “Worlds”',
      }),
    ])
  })

  it('refuses an Opponent’s Team for an Opponent with no Round in that Tournament, or listed twice', () => {
    const file = current()
    const [team] = file.tournaments[0]!.opponentTeams
    file.tournaments[0]!.opponentTeams.push(
      { ...team!, id: '00000000-0000-4000-8000-000000000020' },
      { ...team!, id: '00000000-0000-4000-8000-000000000021', opponentId: otherId },
    )
    expect(check(file).map((issue) => [issue.path.join('.'), issue.message])).toEqual([
      [
        'tournaments.0.opponentTeams.1.opponentId',
        'This Opponent’s Team is listed twice in this Tournament.',
      ],
      [
        'tournaments.0.opponentTeams.2.opponentId',
        'No Round in this Tournament is against this Opponent.',
      ],
    ])
  })

  it('refuses an Opponent’s Age Division for an Opponent with no Round in that Tournament, or listed twice', () => {
    const file = current()
    const [division] = file.tournaments[0]!.opponentAgeDivisions
    file.tournaments[0]!.opponentAgeDivisions.push(
      { ...division!, id: '00000000-0000-4000-8000-000000000022' },
      { ...division!, id: '00000000-0000-4000-8000-000000000023', opponentId: otherId },
    )
    expect(check(file).map((issue) => [issue.path.join('.'), issue.message])).toEqual([
      [
        'tournaments.0.opponentAgeDivisions.1.opponentId',
        'This Opponent’s Age Division is listed twice in this Tournament.',
      ],
      [
        'tournaments.0.opponentAgeDivisions.2.opponentId',
        'No Round in this Tournament is against this Opponent.',
      ],
    ])
  })

  it('refuses species, items and moves the install doesn’t know, in Teams and Team snapshots', () => {
    const file = versionOne()
    file.teams[0]!.pokemon = [{ ...pokemon[0]!, item: 'notanitem' }]
    file.tournaments[0]!.team!.pokemon = [{ ...pokemon[0]!, species: 'agumon' }]
    expect(check(file)).toEqual([
      expect.objectContaining({ path: ['teams', 0, 'pokemon', 0, 'item'], record: 'Team “Rain”' }),
      expect.objectContaining({
        path: ['tournaments', 0, 'team', 'pokemon', 0, 'species'],
        record: 'Tournament “Worlds”',
      }),
    ])
  })

  it('refuses a Game with a species the install doesn’t know', () => {
    const file = versionOne()
    file.tournaments[0]!.rounds[0]!.games = [{ number: 1, brought: ['agumon'] }] as never
    expect(check(file)).toEqual([
      expect.objectContaining({
        path: ['tournaments', 0, 'rounds', 0, 'games', 0, 'brought', 0],
        record: 'Tournament “Worlds”, Round 1',
      }),
    ])
  })

  it('applies the rules a Round is saved with', () => {
    const file = versionOne()
    Object.assign(file.tournaments[0]!.rounds[0]!, { gameScore: { won: 2, lost: 2 } })
    expect(check(file)).toEqual([
      expect.objectContaining({ path: ['tournaments', 0, 'rounds', 0, 'gameScore'] }),
    ])
  })

  it('refuses two Rounds in one Tournament with the same Swiss round number or Top cut stage', () => {
    const file = versionOne()
    const [first] = file.tournaments[0]!.rounds
    const top8 = {
      ...first!,
      phase: 'top-cut',
      roundNumber: null,
      stage: 'top-8',
    } as never as typeof first & {}
    file.tournaments[0]!.rounds.push(
      { ...first!, id: '00000000-0000-4000-8000-000000000010' },
      { ...top8, id: '00000000-0000-4000-8000-000000000011' },
      { ...top8, id: '00000000-0000-4000-8000-000000000012' },
    )
    expect(check(file).map((issue) => [issue.record, issue.message])).toEqual([
      ['Tournament “Worlds”, Round 1', 'Round 1 is listed twice in this Tournament.'],
      ['Tournament “Worlds”, Top 8', 'Top 8 is listed twice in this Tournament.'],
    ])
  })

  it('refuses a Round against an Opponent in neither the file nor the account', () => {
    const file = versionOne()
    file.opponents = []
    expect(check(file)).toEqual([
      expect.objectContaining({
        path: ['tournaments', 0, 'rounds', 0, 'opponentId'],
        message: 'Its Opponent isn’t in the file or in your account.',
      }),
    ])
    expect(check(file, { ...noAccount, opponentIds: new Set([ids.opponent]) })).toEqual([])
  })

  it('lets a Team snapshot point at a Team that is gone, since it keeps its own copy', () => {
    const file = versionOne()
    file.tournaments[0]!.team!.teamId = otherId
    expect(check(file)).toEqual([])
  })

  it('refuses the same id twice for an Opponent’s Team or Age Division', () => {
    const file = current()
    file.tournaments.push({
      ...file.tournaments[0]!,
      id: otherId,
      name: 'Euros',
      rounds: [{ ...file.tournaments[0]!.rounds[0]!, id: '00000000-0000-4000-8000-000000000022' }],
    })
    expect(check(file)).toEqual([
      expect.objectContaining({
        path: ['tournaments', 1, 'opponentTeams', 0, 'id'],
        message: 'This ID is used twice in the file.',
      }),
      expect.objectContaining({
        path: ['tournaments', 1, 'opponentAgeDivisions', 0, 'id'],
        message: 'This ID is used twice in the file.',
      }),
    ])
  })

  it('refuses the same id twice for one kind of record', () => {
    const file = versionOne()
    file.teams.push({ ...file.teams[0]!, name: 'Sun' })
    expect(check(file)).toEqual([
      expect.objectContaining({
        path: ['teams', 1, 'id'],
        record: 'Team “Sun”',
        message: 'This ID is used twice in the file.',
      }),
    ])
  })
})

describe('Importing Player details', () => {
  const blank = playerDetailsSchema.parse({})
  const fromFile = {
    playerName: 'Ash Ketchum',
    trainerName: 'Ash',
    switchProfileName: 'ash',
    playerId: '1234567',
    supportId: 'ABCD-EFGH',
    ageDivision: 'Masters',
    dateOfBirth: '1997-04-01',
  } as const

  it('takes every Player detail from the file when the User has none', () => {
    expect(importedPlayerDetails(blank, fromFile)).toEqual(fromFile)
  })

  it('never changes a Player detail the User has filled in', () => {
    const own = { ...blank, playerName: 'Satoshi', ageDivision: 'Senior' as const }
    expect(importedPlayerDetails(own, fromFile)).toEqual({
      ...fromFile,
      playerName: 'Satoshi',
      ageDivision: 'Senior',
    })
  })

  it('leaves a field empty when the file has it empty too', () => {
    expect(importedPlayerDetails(blank, { ...fromFile, supportId: '', dateOfBirth: null })).toEqual(
      { ...fromFile, supportId: '', dateOfBirth: null },
    )
  })
})
