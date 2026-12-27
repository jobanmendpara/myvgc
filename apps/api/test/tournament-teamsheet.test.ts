import { readFile } from 'node:fs/promises'
import { TEAMSHEET_TOO_LARGE } from '@myvgc/core'
import { eq } from 'drizzle-orm'
import { PDFDocument } from 'pdf-lib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { team, tournament } from '../src/db/schema'
import { APP_URL, type TestApp, createTestApp, json, post, put, signUp } from './app'

// The core reader's fixture: a teamsheet.gg download with made-up Player details. Its Team is
// Charizard, Venusaur, Whimsicott, Kingambit, Garchomp and Basculegion.
const FIXTURE = new URL(
  '../../../packages/core/test/fixtures/teamsheet-gg-filled.pdf',
  import.meta.url,
)

const PLAYER = {
  playerName: 'Ash Ketchum',
  trainerName: 'ASH',
  switchProfileName: 'ashk',
  playerId: '1234567',
  supportId: 'ABCD-1234',
  ageDivision: 'Masters',
  dateOfBirth: null,
}

const TOURNAMENT = {
  name: 'Lille Regional',
  startDate: '2026-03-14',
  eventTier: 'regional',
  regulation: 'M-C',
}

// Stat Points and a Stat Alignment on every build, with a moves list in an order of its own.
const TEAM_PASTE = `Floette-Eternal @ Floettite
Ability: Flower Veil
EVs: 2 HP / 32 SpA / 32 Spe
Timid Nature
- Moonblast
- Protect

Incineroar @ Sitrus Berry
Ability: Intimidate
EVs: 32 HP / 32 Atk / 2 Def
Adamant Nature
- Fake Out
- Flare Blitz
- Knock Off
- Parting Shot`

// No Stat Points and no Stat Alignment: the Teamsheet's stat boxes stay blank (ADR 20).
const BARE_PASTE = `Incineroar @ Sitrus Berry
Ability: Intimidate
- Fake Out
- Flare Blitz`

// Every field of the staff page's Pokémon boxes (19 up, 22 apart, 14 fields each).
const STAFF_FIELDS = Array.from({ length: 6 }, (_, box) =>
  Array.from({ length: 14 }, (_, offset) => `f${19 + box * 22 + offset}`),
).flat()

/** A PDF with some form fields changed, such as `{ f10: '' }`. */
async function edited(bytes: Uint8Array | Buffer, fields: Record<string, string>) {
  const doc = await PDFDocument.load(bytes)
  const form = doc.getForm()
  for (const [name, text] of Object.entries(fields))
    form.getTextField(name).setText(text || undefined)
  return doc.save()
}

// Reading and writing a Teamsheet is CPU-bound PDF work (see core's teamsheet tests), so the time
// limit is there to catch a hang.
describe('POST /api/tournaments/:id/teamsheet', { timeout: 30_000 }, () => {
  let t: TestApp
  let ash: string
  afterEach(async () => {
    vi.restoreAllMocks()
    await t?.client.close()
  })

  async function start() {
    t = await createTestApp()
    ash = (await signUp(t.app, 'ash@example.com')).cookie
  }

  async function newTournament(more: Record<string, unknown> = {}, cookie = ash) {
    const res = await post(t.app, '/api/tournaments', { ...TOURNAMENT, ...more }, cookie)
    expect(res.status).toBe(201)
    return (await json(res)).id as string
  }

  /** A Tournament whose Team snapshot is a new Team made from `paste`. */
  async function tournamentWithTeam(paste = TEAM_PASTE, more: Record<string, unknown> = {}) {
    const id = await newTournament(more)
    const created = await json(
      await post(t.app, '/api/teams', { name: 'Fairy rain', regulation: 'M-C', paste }, ash),
    )
    const linked = await put(t.app, `/api/tournaments/${id}/team`, { teamId: created.team.id }, ash)
    expect(linked.status).toBe(200)
    return id
  }

  /** The Teamsheet the app makes for the Tournament's Team snapshot. */
  async function download(id: string) {
    const res = await post(t.app, `/api/tournaments/${id}/team/teamsheet`, PLAYER, ash)
    expect(res.status).toBe(200)
    return new Uint8Array(await res.arrayBuffer())
  }

  /** Sends a file the way the web app does: one `file` field of a multipart form. */
  function upload(id: string, file?: Uint8Array | Buffer | Blob, cookie = ash, name = 'sheet.pdf') {
    const form = new FormData()
    if (file) form.append('file', file instanceof Blob ? file : new Blob([file]), name)
    return t.app.request(`/api/tournaments/${id}/teamsheet`, {
      method: 'POST',
      headers: { origin: APP_URL, cookie },
      body: form,
    })
  }

  const snapshotOf = async (id: string) =>
    (await t.db.select().from(tournament).where(eq(tournament.id, id)))[0]

  describe('same', () => {
    it('answers "same" for the Teamsheet downloaded from the same Tournament, and writes nothing', async () => {
      await start()
      const id = await tournamentWithTeam()
      const sheet = await download(id)
      const before = { tournament: await snapshotOf(id), teams: await t.db.select().from(team) }

      const res = await upload(id, sheet)

      expect(res.status).toBe(200)
      expect(await json(res)).toEqual({ result: 'same' })
      expect(await snapshotOf(id)).toEqual(before.tournament)
      expect(await t.db.select().from(team)).toEqual(before.teams)
    })

    it('answers "same" for a Team with no Stat Points and no Stat Alignment', async () => {
      await start()
      const id = await tournamentWithTeam(BARE_PASTE)

      expect(await json(await upload(id, await download(id)))).toEqual({ result: 'same' })
    })

    it('says nothing in the logs', async () => {
      await start()
      const id = await tournamentWithTeam()
      const sheet = await download(id)
      const logs = [
        vi.spyOn(console, 'log'),
        vi.spyOn(console, 'info'),
        vi.spyOn(console, 'warn'),
        vi.spyOn(console, 'error'),
      ]

      await upload(id, sheet)

      for (const log of logs) expect(log).not.toHaveBeenCalled()
    })
  })

  describe('a different Teamsheet', () => {
    it('answers a draft Team with its name, flags and the Tournament’s Regulation, and saves nothing', async () => {
      await start()
      const id = await tournamentWithTeam(TEAM_PASTE, { regulation: 'M-B' })
      const before = await snapshotOf(id)

      const res = await upload(id, await readFile(FIXTURE))

      expect(res.status).toBe(200)
      const body = await json(res)
      expect(body.result).toBe('draft')
      expect(Object.keys(body.draft).sort()).toEqual([
        'flags',
        'name',
        'pokemon',
        'regulation',
        'replicaTeamId',
      ])
      expect(body.draft).toMatchObject({
        name: 'Lille Regional Team',
        replicaTeamId: '9TCG84KWXK',
        regulation: 'M-B',
        flags: [],
      })
      expect(body.draft.pokemon).toHaveLength(6)
      expect(body.draft.pokemon[0]).toMatchObject({
        species: 'charizard',
        names: { species: 'Charizard', item: 'Charizardite Y' },
      })
      expect(await snapshotOf(id)).toEqual(before)
      expect(await t.db.select().from(team)).toHaveLength(1)
    })

    it('is different when one build changed', async () => {
      await start()
      const id = await tournamentWithTeam()
      // The first Pokémon's held item is the box's fourth field.
      const sheet = await edited(await download(id), { f22: 'Leftovers' })

      expect((await json(await upload(id, sheet))).result).toBe('draft')
    })

    it('names a blank draft "<Tournament name> Team", cut to 100 characters', async () => {
      await start()
      const short = await newTournament()
      const long = await newTournament({ name: 'x'.repeat(100) })
      const blank = await edited(await readFile(FIXTURE), { f10: '', f11: '' })

      expect((await json(await upload(short, blank))).draft.name).toBe('Lille Regional Team')
      const { draft } = await json(await upload(long, blank))
      expect(draft.name).toBe('x'.repeat(100))
      expect(draft.name).toHaveLength(100)
    })

    it('answers a draft for a Tournament with no linked Team', async () => {
      await start()
      const id = await newTournament()

      const body = await json(await upload(id, await readFile(FIXTURE)))

      expect(body.result).toBe('draft')
      expect(body.draft.regulation).toBe('M-C')
      expect(body.draft.pokemon).toHaveLength(6)
    })

    it('never answers "same" for a read with flags', async () => {
      await start()
      const id = await tournamentWithTeam()
      const sheet = await download(id)
      // Not a Pokémon in Champions: the reader leaves it out and flags it.
      const flagged = await edited(sheet, { f22: 'Notanitem' })

      const body = await json(await upload(id, flagged))

      expect(body.result).toBe('draft')
      expect(body.draft.flags.length).toBeGreaterThan(0)
    })

    it('counts a Teamsheet with only the opponents page filled in as different', async () => {
      await start()
      const id = await tournamentWithTeam()
      // The staff page, with the stat values, is emptied; the opponents page still has every build.
      const noStats = await edited(
        await download(id),
        Object.fromEntries(STAFF_FIELDS.map((field) => [field, ''])),
      )

      const body = await json(await upload(id, noStats))

      expect(body.result).toBe('draft')
      expect(body.draft.pokemon).toHaveLength(2)
    })
  })

  describe('what is no longer kept', () => {
    it('has no Teamsheet field on the Tournament, and no routes to fetch, replace or delete a file', async () => {
      await start()
      const id = await tournamentWithTeam()
      await upload(id, await download(id))

      const view = await json(
        await t.app.request(`/api/tournaments/${id}`, { headers: { cookie: ash } }),
      )
      expect(view).not.toHaveProperty('teamsheet')
      for (const method of ['GET', 'PUT', 'DELETE'])
        expect(
          (
            await t.app.request(`/api/tournaments/${id}/teamsheet`, {
              method,
              headers: { origin: APP_URL, cookie: ash },
            })
          ).status,
        ).toBe(404)
      expect(
        (await post(t.app, `/api/tournaments/${id}/teamsheet/read`, undefined, ash)).status,
      ).toBe(404)
    })
  })

  describe('refusals', () => {
    it('answers 422 with the reader’s message for a PDF that is no Teamsheet', async () => {
      await start()
      const id = await newTournament()
      const blank = await (await PDFDocument.create()).save()

      const res = await upload(id, blank)

      expect(res.status).toBe(422)
      expect(await json(res)).toEqual({
        error:
          "This isn't a recognised Teamsheet. MyVGC reads Teamsheets filled in on teamsheet.gg.",
      })
    })

    it('answers 422 with the reader’s message for a file that is not a PDF', async () => {
      await start()
      const id = await newTournament()

      const res = await upload(id, new TextEncoder().encode('Just some text, not a PDF.'))

      expect(res.status).toBe(422)
      expect(await json(res)).toEqual({ error: "This file isn't a PDF MyVGC can open." })
    })

    it('answers 413 above 5 MB', async () => {
      await start()
      const id = await newTournament()

      const res = await upload(id, new Uint8Array(5 * 1024 * 1024 + 1))

      expect(res.status).toBe(413)
      expect(await json(res)).toEqual({ error: TEAMSHEET_TOO_LARGE })
    })

    it('answers 400 when no file is sent', async () => {
      await start()
      const id = await newTournament()

      expect((await upload(id)).status).toBe(400)
    })

    it('answers 404 for another User’s Tournament, even with a Teamsheet that would read', async () => {
      await start()
      const id = await tournamentWithTeam()
      const misty = (await signUp(t.app, 'misty@example.com')).cookie

      const res = await upload(id, await download(id), misty)

      expect(res.status).toBe(404)
      expect(await json(res)).toEqual({ error: 'Not found' })
    })

    it('answers 404 for a Tournament that does not exist', async () => {
      await start()
      const sheet = await readFile(FIXTURE)

      expect((await upload('0198f5b1-6c0e-7d3e-8a52-3b6d2c1e4f70', sheet)).status).toBe(404)
      expect((await upload('not-an-id', sheet)).status).toBe(404)
    })

    it('needs a session', async () => {
      await start()
      const id = await newTournament()

      expect((await upload(id, await readFile(FIXTURE), '')).status).toBe(401)
    })
  })
})
