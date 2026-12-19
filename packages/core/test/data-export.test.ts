import { describe, expect, it } from 'vitest'
import { calendar } from './calendar-fixture'
import { DATA_EXPORT_VERSION, readDataExport } from '../src/schema'
import {
  current,
  ids,
  versionFive,
  versionFour,
  versionOne,
  versionThree,
  versionTwo,
} from './data-export-file'

describe('Reading a Data export', () => {
  it('reads a file in the current version', () => {
    const read = readDataExport(current(), calendar)
    expect(read).toMatchObject({ ok: true })
    if (!read.ok) return
    expect(read.file.version).toBe(DATA_EXPORT_VERSION)
    expect(read.file.tournaments[0]!.rounds[0]!.opponentId).toBe(ids.opponent)
    expect(read.file.opponents[0]!.noteEntries).toHaveLength(1)
    expect(read.file.tournaments[0]!.opponentTeams[0]!.opponentId).toBe(ids.opponent)
    expect(read.file.playerDetails.playerId).toBe('1234567')
    expect(read.file.teams[0]!.replicaTeamId).toBe('9TCG84KWXK')
    expect(read.file.tournaments[0]!.opponentAgeDivisions[0]!.ageDivision).toBe('Junior')
  })

  it('upgrades a version 1 file, whose Tournaments have no Opponent’s Teams', () => {
    const read = readDataExport(versionOne(), calendar)
    if (!read.ok) throw new Error('should read')
    expect(read.file.version).toBe(DATA_EXPORT_VERSION)
    expect(read.file.tournaments[0]!.opponentTeams).toEqual([])
  })

  it('upgrades a version 2 file, which has no Player details, to blank ones', () => {
    const read = readDataExport(versionTwo(), calendar)
    if (!read.ok) throw new Error('should read')
    expect(read.file.version).toBe(DATA_EXPORT_VERSION)
    expect(read.file.playerDetails).toEqual({
      playerName: '',
      trainerName: '',
      switchProfileName: '',
      playerId: '',
      supportId: '',
      ageDivision: null,
      dateOfBirth: null,
    })
  })

  it('upgrades a version 3 file, whose Teams have no Replica Team ID, to none', () => {
    const read = readDataExport(versionThree(), calendar)
    if (!read.ok) throw new Error('should read')
    expect(read.file.version).toBe(DATA_EXPORT_VERSION)
    expect(read.file.teams[0]!.replicaTeamId).toBe('')
  })

  it('upgrades a version 4 file, reading its Grassroots Tournaments as Local', () => {
    const file = versionFour()
    file.tournaments[0]!.eventTier = 'grassroots'
    const read = readDataExport(file, calendar)
    if (!read.ok) throw new Error('should read')
    expect(read.file.version).toBe(DATA_EXPORT_VERSION)
    expect(read.file.tournaments[0]!.eventTier).toBe('local')
  })

  it('upgrades a version 5 file, whose Tournaments have no Opponent’s Age Divisions', () => {
    const read = readDataExport(versionFive(), calendar)
    if (!read.ok) throw new Error('should read')
    expect(read.file.version).toBe(DATA_EXPORT_VERSION)
    expect(read.file.tournaments[0]!.opponentAgeDivisions).toEqual([])
  })

  it('names Player details as the record a broken Player detail is in', () => {
    const file = current()
    file.playerDetails.ageDivision = 'Elder'
    const read = readDataExport(file, calendar)
    if (read.ok) throw new Error('should not read')
    expect(read.issues[0]).toMatchObject({
      path: ['playerDetails', 'ageDivision'],
      record: 'Player details',
    })
  })

  it('refuses a file from a newer version, asking to update the install', () => {
    const read = readDataExport({ ...versionOne(), version: DATA_EXPORT_VERSION + 1 }, calendar)
    expect(read).toMatchObject({ ok: false })
    if (read.ok) return
    expect(read.issues[0]!.message).toMatch(/newer version of MyVGC.*Update/)
  })

  it.each([
    ['another format', { format: 'something-else' }],
    ['no version', { version: undefined }],
    ['version 0', { version: 0 }],
    ['a version that is not a whole number', { version: 1.5 }],
  ])('refuses a file with %s', (_, header) => {
    const read = readDataExport({ ...versionOne(), ...header }, calendar)
    expect(read.ok).toBe(false)
  })

  it.each([null, 'not json', [], 42])('refuses %j as not a Data export', (input) => {
    expect(readDataExport(input, calendar).ok).toBe(false)
  })

  it('names the record a broken field belongs to', () => {
    const file = versionOne()
    file.tournaments[0]!.rounds[0]!.result = 'draw'
    const read = readDataExport(file, calendar)
    expect(read).toMatchObject({ ok: false })
    if (read.ok) return
    expect(read.issues[0]).toMatchObject({
      path: ['tournaments', 0, 'rounds', 0, 'result'],
      record: 'Tournament “Worlds”, Round 1',
    })
  })

  it('names Teams, Opponents and their Note entries by what the User calls them', () => {
    const file = versionOne()
    file.teams[0]!.name = ''
    file.opponents[0]!.noteEntries[0]!.text = ''
    const read = readDataExport(file, calendar)
    if (read.ok) throw new Error('should not read')
    expect(read.issues.map((issue) => issue.record)).toEqual([
      'Team 1',
      'Opponent “Wolfe”, Note entry of 2026-09-19',
    ])
  })

  describe('naming a Regulation this install’s calendar lacks', () => {
    const withoutMC = {
      ...calendar,
      regulations: calendar.regulations.filter((p) => p.regulation !== 'M-C'),
    }

    it('is refused whole, leading with a summary that counts the records using it', () => {
      const read = readDataExport(current(), withoutMC)
      if (read.ok) throw new Error('should not read')
      expect(read.issues).toEqual([
        {
          path: [],
          record: 'The file',
          message:
            'This file uses Regulation M-C, which this install’s calendar doesn’t have (1 Team, 1 Tournament). Ask this install’s Admin to add it, then import again.',
        },
        {
          path: ['teams', 0, 'regulation'],
          record: 'Team “Rain”',
          message: 'Regulation M-C isn’t on this install’s calendar.',
        },
        {
          path: ['tournaments', 0, 'regulation'],
          record: 'Tournament “Worlds”',
          message: 'Regulation M-C isn’t on this install’s calendar.',
        },
        {
          path: ['tournaments', 0, 'team', 'regulation'],
          record: 'Tournament “Worlds”',
          message: 'Regulation M-C isn’t on this install’s calendar.',
        },
      ])
    })

    it('names each missing Regulation, before any other problem', () => {
      const file = current()
      file.teams[0]!.regulation = 'M-Z'
      file.tournaments[0]!.rounds[0]!.result = 'draw' as never
      const read = readDataExport(file, withoutMC)
      if (read.ok) throw new Error('should not read')
      expect(read.issues[0]!.message).toBe(
        'This file uses Regulations M-Z (1 Team) and M-C (1 Tournament), which this install’s calendar doesn’t have. Ask this install’s Admin to add them, then import again.',
      )
      expect(read.issues.at(-1)!.path).toEqual(['tournaments', 0, 'rounds', 0, 'result'])
    })

    it('still hands back the file read, so the rest of it can be checked in the same pass', () => {
      const read = readDataExport(current(), withoutMC)
      if (read.ok) throw new Error('should not read')
      expect(read.file?.teams[0]!.name).toBe('Rain')

      const broken = current()
      broken.tournaments[0]!.rounds[0]!.result = 'draw' as never
      const unread = readDataExport(broken, withoutMC)
      if (unread.ok) throw new Error('should not read')
      expect(unread.file).toBeUndefined()
    })

    it('tells an Admin they can add it on the Admin page', () => {
      const one = readDataExport(current(), withoutMC, { admin: true })
      if (one.ok) throw new Error('should not read')
      expect(one.issues[0]!.message).toMatch(
        /Ask this install’s Admin to add it, then import again\. You can add it on the Admin page\.$/,
      )
      const file = current()
      file.teams[0]!.regulation = 'M-Z'
      const two = readDataExport(file, withoutMC, { admin: true })
      if (two.ok) throw new Error('should not read')
      expect(two.issues[0]!.message).toMatch(/You can add them on the Admin page\.$/)
    })
  })

  it('keeps every id and timestamp', () => {
    const read = readDataExport(current(), calendar)
    if (!read.ok) throw new Error('should read')
    expect(read.file).toEqual(current())
  })
})
