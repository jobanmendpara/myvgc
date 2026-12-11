// `pnpm --filter @myvgc/core showdown:extract <commit>`: checks out smogon/pokemon-showdown at a
// full commit hash, builds it, and writes each Champions mod's data from its own `Dex` to
// `packages/core/data/showdown/` (ADR 41):
// - `<mod>.json` for each mod in REGULATION_MODS
// - `commits.json`, the Showdown commit each one came from
// - `commit-dates.json`, when each of those commits was made, by full hash (for the Admin page)
// - `mods.json`, every Champions mod Showdown has at the commit given, extracted or not
// - `LICENSE`, Showdown's own (MIT)
// A frozen mod keeps the data it has; to extract it again at its own commit (after a change to
// the extractor), delete its JSON. Nothing is written unless every mod extracts.
// It runs the code of the commit it is given, so only give it one from Showdown's repository.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { REGULATION_MODS } from '../src/calendar.ts'
import { FROZEN_MODS } from '../src/showdown-commits.ts'
import type { ExtractedSet } from '../src/showdown-set.ts'
import {
  type ShowdownDex,
  championsMods,
  commitDate,
  extractSet,
  planExtraction,
} from './showdown-data.ts'

const REPOSITORY = 'https://github.com/smogon/pokemon-showdown.git'

const output = new URL('../data/showdown/', import.meta.url)
const setFile = (mod: string) => new URL(`${mod}.json`, output)
const commitsFile = new URL('commits.json', output)
const datesFile = new URL('commit-dates.json', output)
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

async function recordedCommits(): Promise<Record<string, string>> {
  if (!existsSync(commitsFile)) return {}
  const commits = JSON.parse(await readFile(commitsFile, 'utf8')) as Record<string, string>
  return Object.fromEntries(Object.entries(commits).filter(([mod]) => existsSync(setFile(mod))))
}

async function recordedDates(): Promise<Record<string, string>> {
  if (!existsSync(datesFile)) return {}
  return JSON.parse(await readFile(datesFile, 'utf8')) as Record<string, string>
}

/** Checks out and builds Showdown at `commit` in `folder`, and returns its `Dex` and commit date. */
function buildShowdown(commit: string, folder: string): { Dex: ShowdownDex; committed: string } {
  const run = (command: string, args: string[]) =>
    execFileSync(command, args, { cwd: folder, stdio: ['ignore', 'ignore', 'inherit'] })
  run('git', ['init', '--quiet'])
  run('git', ['fetch', '--quiet', '--depth', '1', REPOSITORY, commit])
  run('git', ['checkout', '--quiet', 'FETCH_HEAD'])
  const committed = commitDate(
    execFileSync('git', ['show', '-s', '--format=%ct', 'HEAD'], { cwd: folder, encoding: 'utf8' }),
  )
  run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'])
  run('node', ['build'])
  const Dex = createRequire(join(folder, 'package.json'))('./dist/sim/dex.js').Dex as ShowdownDex
  return { Dex, committed }
}

const commit = process.argv[2]
if (!commit) throw new Error('Usage: pnpm --filter @myvgc/core showdown:extract <commit>')

const mods = [...new Set(Object.values(REGULATION_MODS).filter((mod) => mod !== null))]
const recorded = await recordedCommits()
const dates = await recordedDates()
const plan = planExtraction(mods, commit, FROZEN_MODS, recorded)

const work = await mkdtemp(join(tmpdir(), 'showdown-'))
try {
  const sets: Record<string, ExtractedSet> = {}
  const commits = { ...recorded }
  let showdownMods: string[] = []
  for (const [from, extracting] of plan) {
    console.log(`Building Showdown at ${from}`)
    const folder = join(work, from)
    await mkdir(folder)
    const { Dex, committed } = buildShowdown(from, folder)
    dates[from] = committed
    if (from === commit) showdownMods = championsMods(Dex)
    for (const { mod, showdownMod } of extracting) {
      sets[mod] = extractSet(Dex, showdownMod)
      commits[mod] = from
    }
  }

  // The date of each commit in use, by full hash. A frozen mod's commit isn't built again, so its
  // date is the one recorded already.
  const used = [...new Set(mods.map((mod) => commits[mod]!))].sort()
  const missing = used.filter((sha) => !dates[sha])
  if (missing.length) {
    throw new Error(
      `No date is recorded for ${missing.join(', ')}. Add it to commit-dates.json: gh api repos/smogon/pokemon-showdown/commits/<sha> --jq .commit.committer.date`,
    )
  }

  await mkdir(output, { recursive: true })
  for (const [mod, set] of Object.entries(sets)) {
    await writeFile(setFile(mod), json(set))
    console.log(`Wrote ${mod}.json from ${commits[mod]}`)
  }
  await writeFile(commitsFile, json(Object.fromEntries(mods.map((mod) => [mod, commits[mod]]))))
  await writeFile(datesFile, json(Object.fromEntries(used.map((sha) => [sha, dates[sha]]))))
  await writeFile(new URL('mods.json', output), json(showdownMods))
  await copyFile(join(work, commit, 'LICENSE'), new URL('LICENSE', output))
} finally {
  await rm(work, { recursive: true, force: true })
}
