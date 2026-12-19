// Domain logic for MyVGC. No I/O, so the API and the web app can both use it.
// This entry point loads the Champions data (about 350 KB gzipped); the web app imports
// `@myvgc/core/schema` instead.
export * from './schema'
export {
  champions,
  championsNames,
  displayName,
  upstreamRegulationEntry,
  upstreamValue,
  type ChampionsKind,
} from './champions'
export {
  BALANCE_CORRECTIONS,
  balanceCorrectionProblems,
  type BalanceCorrection,
} from './balance-corrections'
export {
  REGULATION_CORRECTIONS,
  regulationCorrectionProblems,
  type RegulationCorrection,
} from './regulation-corrections'
export { gameDataView, type GameDataInput } from './game-data'
export { championsPokedex } from './pokedex-data'
export { checkGames, checkPokemon, type PokemonIssue } from './check-pokemon'
export { judgeTeam } from './legality'
export { POKEAPI_SPRITES, SPRITE_FILES } from './sprites'
export { ITEM_ICON_FILES, POKEAPI_ICONS, TYPE_ICON_NUMBERS } from './icons'
export { pictureGaps, pictureGapsReport, type PictureGaps } from './picture-gaps'
export { addRows, derivePictureRows, itemIconFile, withPin } from './picture-rows'
export { nameBuild } from './names'
export { readTeamsheet, type ReadTeamsheetResult } from './teamsheet'
export { sameBuilds, type BaseStatsOf } from './same-builds'
export {
  NO_POKEMON_SEEN,
  NO_SUPPORTED_IMAGE,
  readSeenTeam,
  SEEN_IMAGE_KINDS,
  seenTeamSchema,
  UNSURE_FIELDS,
  UNSURE_TEAM_FIELDS,
  type SeenTeam,
} from './seen-team'
export { readPaste, writePaste, type PasteIssue, type ReadPasteResult } from './paste'
export {
  checkDataExport,
  importedPlayerDetails,
  settleImportedRound,
  type ImportAccount,
} from './data-import'
export {
  TEAM_LIST_SHA256,
  writeTeamsheet,
  type WriteTeamsheetInput,
  type WriteTeamsheetResult,
} from './teamsheet-writer'
