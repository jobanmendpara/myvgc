import { MAX_TEAMSHEET_BYTES, TEAMSHEET_TOO_LARGE } from '@myvgc/core/schema'
import { FetchError } from 'ofetch'
import { describe, expect, it } from 'vitest'
import {
  failedUpload,
  teamsheetCard,
  type TeamsheetCardInput,
  uploadTeamsheet,
} from '../app/lib/teamsheet-upload'

// The Teamsheet card on a Tournament's page: what it shows in each state, and how a file is sent
// (ADR 49: the file is read and dropped, never kept).

/** The error `$fetch` throws for an answer with this status and JSON body. */
const answered = (statusCode: number, data?: { error: string }) =>
  Object.assign(new FetchError(`HTTP ${statusCode}`), { statusCode, data })

const LINKED: TeamsheetCardInput = {
  online: true,
  unsynced: false,
  hasTeam: true,
  reading: false,
  outcome: null,
}

describe('the Teamsheet card', () => {
  it('offers Upload and Download for a Tournament with a Team, and says the file is not kept', () => {
    const card = teamsheetCard(LINKED)

    expect(card.canUpload).toBe(true)
    expect(card.canDownload).toBe(true)
    expect(card.uploadLabel).toBe('Upload Teamsheet')
    expect(card.intro).toContain("The file you upload isn't kept.")
    expect(card.hint).toBe('')
    expect(card.result).toBeNull()
  })

  it('offers Upload alone before a Team is linked, and says Upload starts a Team', () => {
    const card = teamsheetCard({ ...LINKED, hasTeam: false })

    expect(card.canUpload).toBe(true)
    expect(card.canDownload).toBe(false)
    expect(card.intro).toContain('No Team linked yet.')
    expect(card.intro).toContain("The file you upload isn't kept.")
  })

  it('says a matching sheet matches the Team on this Tournament and that nothing changed', () => {
    const card = teamsheetCard({ ...LINKED, outcome: { kind: 'same' } })

    expect(card.result).toEqual({
      kind: 'same',
      text: 'This Teamsheet matches the Team on this Tournament. Nothing changed.',
    })
  })

  it("shows the reader's message when the file isn't a Teamsheet, and that nothing was changed", () => {
    const card = teamsheetCard({
      ...LINKED,
      outcome: failedUpload(answered(422, { error: "This isn't a recognised Teamsheet." })),
    })

    expect(card.result).toEqual({
      kind: 'failed',
      text: "This isn't a recognised Teamsheet. Nothing was changed.",
    })
  })

  it('shows the size message for a file that is too big, with no promise about changes', () => {
    const card = teamsheetCard({
      ...LINKED,
      outcome: failedUpload(new Error(TEAMSHEET_TOO_LARGE)),
    })

    expect(card.result).toEqual({ kind: 'failed', text: 'The file is larger than 5 MB.' })
  })

  it('shows Reading while the file goes up, and holds Upload meanwhile', () => {
    const card = teamsheetCard({ ...LINKED, reading: true })

    expect(card.uploadLabel).toBe('Reading…')
    expect(card.canUpload).toBe(false)
    expect(card.result).toEqual({ kind: 'reading', text: 'Reading the Teamsheet…' })
  })

  it('disables Upload and Download offline, with a hint', () => {
    const card = teamsheetCard({ ...LINKED, online: false })

    expect(card.canUpload).toBe(false)
    expect(card.canDownload).toBe(false)
    expect(card.hint).toBe('Uploading and downloading a Teamsheet need a connection.')
  })

  it('disables Upload and Download until the Tournament is synced, with a hint', () => {
    const card = teamsheetCard({ ...LINKED, unsynced: true })

    expect(card.canUpload).toBe(false)
    expect(card.canDownload).toBe(false)
    expect(card.hint).toBe('You can upload or download a Teamsheet once this Tournament is synced.')
  })

  it('says it is not synced rather than offline when both are true', () => {
    const card = teamsheetCard({ ...LINKED, online: false, unsynced: true })

    expect(card.hint).toBe('You can upload or download a Teamsheet once this Tournament is synced.')
  })
})

describe('what a failed upload says', () => {
  it("shows the API's own message, with the answer's status deciding whether it was refused", () => {
    expect(failedUpload(answered(413, { error: TEAMSHEET_TOO_LARGE }))).toEqual({
      kind: 'failed',
      message: TEAMSHEET_TOO_LARGE,
      refused: false,
    })
    expect(failedUpload(answered(422, { error: 'No.' }))).toEqual({
      kind: 'failed',
      message: 'No.',
      refused: true,
    })
  })

  it('says the session ended on a 401', () => {
    expect(failedUpload(answered(401)).message).toBe(
      'Your session has ended. Log in again to upload a Teamsheet.',
    )
  })

  it('asks to check the connection when nothing answered', () => {
    expect(failedUpload(new FetchError('network down')).message).toBe(
      "Couldn't read the file. Check your connection and try again.",
    )
  })
})

describe('sending the file', () => {
  const pdf = (size: number) =>
    new File([new Uint8Array(size)], 'sheet.pdf', { type: 'application/pdf' })

  it("posts the file as multipart `file` to the Tournament's teamsheet route", async () => {
    const calls: { url: string; method?: string; body?: BodyInit | null }[] = []
    const answer = { result: 'same' } as const

    const view = await uploadTeamsheet('t1', pdf(1000), async (url, options) => {
      calls.push({ url, ...options })
      return answer
    })

    expect(view).toEqual(answer)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('/api/tournaments/t1/teamsheet')
    expect(calls[0]!.method).toBe('POST')
    const body = calls[0]!.body as FormData
    expect((body.get('file') as File).name).toBe('sheet.pdf')
  })

  it('refuses a file over 5 MB without sending it', async () => {
    let sent = false

    await expect(
      uploadTeamsheet('t1', pdf(MAX_TEAMSHEET_BYTES + 1), async () => {
        sent = true
        return { result: 'same' }
      }),
    ).rejects.toThrow(TEAMSHEET_TOO_LARGE)
    expect(sent).toBe(false)
  })
})
