import {
  MAX_TEAMSHEET_BYTES,
  TEAMSHEET_TOO_LARGE,
  type TeamsheetUploadView,
} from '@myvgc/core/schema'
import { FetchError } from 'ofetch'

// The Teamsheet card on a Tournament's page (ADR 49): an uploaded Teamsheet is read and compared
// with the Tournament's Team snapshot, and the file is dropped. Reading needs the API, so
// everything here is online only (ADR 17), and waits for a Tournament created on this device to
// reach the server first (DEV-204).

/** What the card says when the sheet is the Team on the Tournament already. */
export const MATCHED_MESSAGE =
  'This Teamsheet matches the Team on this Tournament. Nothing changed.'
export const UNSYNCED_HINT =
  'You can upload or download a Teamsheet once this Tournament is synced.'
export const OFFLINE_HINT = 'Uploading and downloading a Teamsheet need a connection.'

/** How an upload that didn't open a draft ended. */
export type UploadOutcome =
  | { kind: 'same' }
  | {
      kind: 'failed'
      message: string
      /** The reader looked at the file and wouldn't have it, so nothing was changed. */
      refused: boolean
    }

type Post = (
  url: string,
  options: { method: 'POST'; body: FormData },
) => Promise<TeamsheetUploadView>

/**
 * Sends the file to `POST /api/tournaments/:id/teamsheet` and gives its answer: `same`, or the
 * draft Team to review. A file over the limit is refused here, before it is sent.
 */
export async function uploadTeamsheet(
  tournamentId: string,
  file: File,
  post: Post = (url, options) => $fetch<TeamsheetUploadView>(url, options),
): Promise<TeamsheetUploadView> {
  if (file.size > MAX_TEAMSHEET_BYTES) throw new Error(TEAMSHEET_TOO_LARGE)
  const body = new FormData()
  body.append('file', file)
  return post(`/api/tournaments/${tournamentId}/teamsheet`, { method: 'POST', body })
}

/** What to tell the User about an upload that failed: the API's own message where it has one. */
export function failedUpload(error: unknown): Extract<UploadOutcome, { kind: 'failed' }> {
  const failed = (message: string, refused = false) =>
    ({ kind: 'failed', message, refused }) as const
  if (error instanceof FetchError) {
    if (error.statusCode === 401)
      return failed('Your session has ended. Log in again to upload a Teamsheet.')
    if (error.data?.error)
      return failed(String(error.data.error), error.statusCode === 422 || error.statusCode === 400)
    return failed("Couldn't read the file. Check your connection and try again.")
  }
  return failed(error instanceof Error ? error.message : "Couldn't read the file. Try again.")
}

export interface TeamsheetCardInput {
  online: boolean
  /** The server doesn't have the Tournament yet. */
  unsynced: boolean
  hasTeam: boolean
  reading: boolean
  outcome: UploadOutcome | null
}

export interface TeamsheetCard {
  intro: string
  uploadLabel: string
  canUpload: boolean
  canDownload: boolean
  /** Why both are disabled, or empty. */
  hint: string
  /** What the last upload came to, shown inside the card. */
  result: { kind: 'reading' | 'same' | 'failed'; text: string } | null
}

/** What the Teamsheet card shows and allows for a Tournament, from what the page knows. */
export function teamsheetCard(input: TeamsheetCardInput): TeamsheetCard {
  const blocked = input.unsynced || !input.online
  const intro = input.hasTeam
    ? "Download the Teamsheet for this Tournament's Team, or upload one to check it against that Team. The file you upload isn't kept."
    : "No Team linked yet. Upload a Teamsheet to start a Team from it. The file you upload isn't kept."
  const { outcome } = input
  const result: TeamsheetCard['result'] = input.reading
    ? { kind: 'reading', text: 'Reading the Teamsheet…' }
    : outcome?.kind === 'same'
      ? { kind: 'same', text: MATCHED_MESSAGE }
      : outcome?.kind === 'failed'
        ? {
            kind: 'failed',
            text: outcome.refused ? `${outcome.message} Nothing was changed.` : outcome.message,
          }
        : null
  return {
    intro,
    uploadLabel: input.reading ? 'Reading…' : 'Upload Teamsheet',
    canUpload: !blocked && !input.reading,
    canDownload: input.hasTeam && !blocked,
    hint: input.unsynced ? UNSYNCED_HINT : !input.online ? OFFLINE_HINT : '',
    result,
  }
}
