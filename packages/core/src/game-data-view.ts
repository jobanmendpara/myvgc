import { z } from 'zod'
import { STAT_IDS } from './build'

// What `GET /api/admin/game-data` answers (#749): the Game data section of the Admin page. Here
// with no Pokémon data, so the web app can import it from `@myvgc/core/schema`; the builder that
// fills it in is `gameDataView` in `game-data.ts`.

/** One Showdown commit the data came from. */
export const gameDataCommitSchema = z.object({
  /** The full commit hash. */
  sha: z.string(),
  /** Its first 8 characters, as the Data version shows it. */
  shortSha: z.string(),
  /** The day it was committed, in UTC, as YYYY-MM-DD. */
  date: z.string(),
  /** The commit's page on GitHub. */
  url: z.string(),
})
export type GameDataCommit = z.infer<typeof gameDataCommitSchema>

/** A calendar Regulation and the Showdown commit its rules came from. */
export const gameDataRegulationSchema = z.object({
  regulation: z.string(),
  /** Null for a Regulation MyVGC has no rules for (such as M-A), so no commit serves it. */
  commit: gameDataCommitSchema.nullable(),
  /** Its data is frozen at a commit other than the one the latest Regulation follows. */
  frozen: z.boolean(),
})
export type GameDataRegulation = z.infer<typeof gameDataRegulationSchema>

/** A commit in the list of every commit the data came from, with the Regulations it serves. */
export const gameDataSourceSchema = gameDataCommitSchema.extend({
  frozen: z.boolean(),
  /** The calendar Regulations it serves, newest first. Empty when it serves none. */
  regulations: z.array(z.string()),
})
export type GameDataSource = z.infer<typeof gameDataSourceSchema>

/** A Balance correction as the Admin page lists it. */
export const gameDataCorrectionSchema = z.object({
  kind: z.enum(['species', 'move']),
  /** The species' or move's display name, such as `Incineroar` or `Rock Slide`. */
  name: z.string(),
  /** The base stat (`hp`, `atk`, `def`, `spa`, `spd`, `spe`) or move field (`power`, `accuracy`, `pp`, `priority`, `chance`). */
  field: z.enum([...STAT_IDS, 'power', 'accuracy', 'pp', 'priority', 'chance']),
  /** For `chance` on a move with several secondary effects: which one, from 0. Otherwise null. */
  secondary: z.number().int().nullable(),
  from: z.number(),
  to: z.number(),
})
export type GameDataCorrection = z.infer<typeof gameDataCorrectionSchema>

export const gameDataViewSchema = z.object({
  /**
   * The release this build is, such as `0.3.1`, or null on a build with no release tag, which
   * the web app shows as "Unreleased build".
   */
  myvgcVersion: z.string().nullable(),
  /** The Data version (see `DATA_VERSION`), such as `dc399880` or `dc399880+1a2b3c4d`. */
  dataVersion: z.string(),
  /** Every calendar Regulation, newest first. */
  regulations: z.array(gameDataRegulationSchema),
  /** Every distinct Showdown commit the data came from, newest first, serving a Regulation or not. */
  commits: z.array(gameDataSourceSchema),
  /** The Balance corrections in force. Empty when there are none. */
  balanceCorrections: z.array(gameDataCorrectionSchema),
})
export type GameDataView = z.infer<typeof gameDataViewSchema>
