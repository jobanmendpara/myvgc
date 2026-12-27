import {
  MAX_TEAMSHEET_BYTES,
  type ReadTeamView,
  type ReadTeamsheetResult,
  TEAMSHEET_TOO_LARGE,
  nameBuild,
  readTeamsheet,
} from '@myvgc/core'
import type { Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { BodyResult } from './helpers'

/** A Teamsheet the reader recognised. */
export type TeamsheetRead = Extract<ReadTeamsheetResult, { ok: true }>

/**
 * Refuses a request body past the largest Teamsheet with 413, before it is read into memory.
 * Both routes that read an uploaded Teamsheet use it.
 */
export const teamsheetBodyLimit = bodyLimit({
  // Room for the multipart wrapping around the file itself.
  maxSize: MAX_TEAMSHEET_BYTES + 64 * 1024,
  onError: (c) => c.json({ error: TEAMSHEET_TOO_LARGE }, 413),
})

/**
 * Reads the Teamsheet PDF sent as the multipart field `file` (ADR 24, ADR 49). A missing file
 * answers 400, a file over the limit 413, and a file that isn't a recognised Teamsheet 422 with
 * the reader's message. The file is only held in memory: never stored, never logged.
 */
export async function readUploadedTeamsheet(
  c: Context,
  missing: string,
): Promise<BodyResult<TeamsheetRead>> {
  const form = await c.req.parseBody().catch(() => undefined)
  const file = form?.file
  if (!(file instanceof File)) return { ok: false, response: c.json({ error: missing }, 400) }
  if (file.size > MAX_TEAMSHEET_BYTES)
    return { ok: false, response: c.json({ error: TEAMSHEET_TOO_LARGE }, 413) }

  const read = await readTeamsheet(new Uint8Array(await file.arrayBuffer()))
  if (!read.ok) return { ok: false, response: c.json({ error: read.error }, 422) }
  return { ok: true, data: read }
}

/** What a read Teamsheet gives the Team builder: a draft Team with what the reader flagged. */
export const draftOf = (read: TeamsheetRead): ReadTeamView => ({
  name: read.name,
  replicaTeamId: read.replicaTeamId,
  pokemon: read.pokemon.map(nameBuild),
  flags: read.flags,
})
