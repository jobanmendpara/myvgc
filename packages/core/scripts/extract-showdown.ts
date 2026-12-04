// `pnpm --filter @myvgc/core showdown:extract <commit>`: checks out smogon/pokemon-showdown at a
// full commit hash, builds it, and writes each Champions mod's data from its own `Dex` to
// `packages/core/data/showdown/` (ADR 41):
// - `<mod>.json` for each mod in REGULATION_MODS
// - `commits.json`, the Showdown commit each one came from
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
import { type ChampionsMod, REGULATION_MODS } from '../src/calendar.ts'
import type { ExtractedSet } from '../src/showdown-set.ts'
import { type ShowdownDex, championsMods, extractSet, planExtraction } from './showdown-data.ts'

const REPOSITORY = 'https://github.com/smogon/pokemon-showdown.git'

/** Mods held at a commit of their own (ADR 41). */
const FROZEN_MODS: Readonly<Partial<Record<ChampionsMod, string>>> = {
  // M-C, which Showdown gave no mod of its own: the commit @pkmn 0.11.0 imported. Remove it only
  // in the change that maps `champions` to a later Regulation.
  champions: 'a78551b070769eb22e5261bb220d21153bf5788c',
}

const output = new URL('../data/showdown/', import.meta.url)
const setFile = (mod: string) => new URL(`${mod}.json`, output)
const commitsFile = new URL('commits.json', output)
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

async function recordedCommits(): Promise<Record<string, string>> {
  if (!existsSync(commitsFile)) return {}
  const commits = JSON.parse(await readFile(commitsFile, 'utf8')) as Record<string, string>
  return Object.fromEntries(Object.entries(commits).filter(([mod]) => existsSync(setFile(mod))))
}

/** Checks out and builds Showdown at `commit` in `folder`, and returns its `Dex`. */
function buildShowdown(commit: string, folder: string): ShowdownDex {
  const run = (command: string, args: string[]) =>
    execFileSync(command, args, { cwd: folder, stdio: ['ignore', 'ignore', 'inherit'] })
  run('git', ['init', '--quiet'])
  run('git', ['fetch', '--quiet', '--depth', '1', REPOSITORY, commit])
  run('git', ['checkout', '--quiet', 'FETCH_HEAD'])
  run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'])
  run('node', ['build'])
  return createRequire(join(folder, 'package.json'))('./dist/sim/dex.js').Dex as ShowdownDex
}

const commit = process.argv[2]
if (!commit) throw new Error('Usage: pnpm --filter @myvgc/core showdown:extract <commit>')

const mods = [...new Set(Object.values(REGULATION_MODS).filter((mod) => mod !== null))]
const recorded = await recordedCommits()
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
    const Dex = buildShowdown(from, folder)
    if (from === commit) showdownMods = championsMods(Dex)
    for (const mod of extracting) {
      sets[mod] = extractSet(Dex, mod)
      commits[mod] = from
    }
  }

  await mkdir(output, { recursive: true })
  for (const [mod, set] of Object.entries(sets)) {
    await writeFile(setFile(mod), json(set))
    console.log(`Wrote ${mod}.json from ${commits[mod]}`)
  }
  await writeFile(commitsFile, json(Object.fromEntries(mods.map((mod) => [mod, commits[mod]]))))
  await writeFile(new URL('mods.json', output), json(showdownMods))
  await copyFile(join(work, commit, 'LICENSE'), new URL('LICENSE', output))
} finally {
  await rm(work, { recursive: true, force: true })
}
