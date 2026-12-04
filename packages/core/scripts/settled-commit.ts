// `pnpm --filter @myvgc/core showdown:settled`: prints the Showdown commit the next Data bump
// takes, by ADR 41's settle rule: the newest commit on smogon/pokemon-showdown's `master` whose own
// `build` check passed, followed by at least 6 hours with no commit to the data. Prints nothing on
// stdout, and says why on stderr, when no commit newer than the pinned one is settled.
//
// Needs `git`, and `gh` with a token (GH_TOKEN) to read check runs. For tests,
// `--repository <url or path>` and `--commits <commits.json>` replace Showdown and the committed pin.
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { pinnedCommit } from './showdown-data.ts'

const SHOWDOWN = 'smogon/pokemon-showdown'
const QUIET_HOURS = 6
const DATA_PATHS = [
  /^data\/mods\/champions/,
  /^data\/(pokedex|moves|items|abilities|learnsets|formats-data)\.ts$/,
  /^data\/text\//,
]

interface Commit {
  sha: string
  /** When it was committed, in seconds since 1970. */
  time: number
  touchesData: boolean
}

interface CheckRun {
  name: string
  conclusion: string | null
  app: { slug: string }
}

const { values: options } = parseArgs({
  options: {
    repository: { type: 'string', default: `https://github.com/${SHOWDOWN}.git` },
    commits: { type: 'string' },
  },
})

const output = (command: string, args: string[]) =>
  execFileSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

/** `master`'s commits after `pinned`, newest first, from a clone of its history without files. */
function commitsAfter(pinned: string, folder: string): Commit[] {
  output('git', [
    ...['clone', '--quiet', '--filter=blob:none', '--no-checkout', '--single-branch'],
    ...['--branch', 'master', options.repository, folder],
  ])
  const git = (...args: string[]) => output('git', ['-C', folder, ...args])
  try {
    git('merge-base', '--is-ancestor', pinned, 'HEAD')
  } catch {
    throw new Error(`The pinned commit ${pinned} isn’t in the history of Showdown’s master.`)
  }
  const log = git(
    ...['log', '--first-parent', '--diff-merges=first-parent', '--no-renames', '--name-only'],
    ...['--format=%x01%H %ct', `${pinned}..HEAD`],
  )
  return log
    .split('\x01')
    .filter(Boolean)
    .map((entry) => {
      const [head, ...paths] = entry.split('\n')
      const [sha, time] = head!.split(' ')
      return {
        sha: sha!,
        time: Number(time),
        touchesData: paths.some((path) => DATA_PATHS.some((data) => data.test(path))),
      }
    })
}

/** Whether Showdown's own `build` check, each job of it, passed on a commit. */
function buildPassed(sha: string): boolean {
  const { check_runs: runs } = JSON.parse(
    output('gh', ['api', `repos/${SHOWDOWN}/commits/${sha}/check-runs?per_page=100`]),
  ) as { check_runs: CheckRun[] }
  const builds = runs.filter(
    ({ name, app }) => app.slug === 'github-actions' && /^build( \(|$)/.test(name),
  )
  return builds.length > 0 && builds.every(({ conclusion }) => conclusion === 'success')
}

/** The newest of `commits` (newest first) that is settled at `now`, in seconds. */
function settledCommit(commits: readonly Commit[], now: number): string | undefined {
  const quiet = QUIET_HOURS * 3600
  return commits.find((commit, index) => {
    const end = commit.time + quiet
    const later = commits.slice(0, index)
    return (
      end <= now &&
      !later.some(({ touchesData, time }) => touchesData && time < end) &&
      buildPassed(commit.sha)
    )
  })?.sha
}

const commitsFile = options.commits ?? new URL('../data/showdown/commits.json', import.meta.url)
const pinned = pinnedCommit(JSON.parse(await readFile(commitsFile, 'utf8')))
const work = await mkdtemp(join(tmpdir(), 'showdown-history-'))
try {
  const found = settledCommit(commitsAfter(pinned, join(work, 'showdown')), Date.now() / 1000)
  if (found) console.log(found)
  else console.error(`No commit after the pinned ${pinned.slice(0, 8)} is settled yet.`)
} finally {
  await rm(work, { recursive: true, force: true })
}
