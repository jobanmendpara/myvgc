// Runs `pnpm factory` through its command entry, factory(), with fake ports and real temporary
// folders standing in for the checkout (.sandcastle/.env, the workspace, .factory/) and
// ~/.config/myvgc-factory. Every port call lands in one ordered list of events, so a test can check
// both what the factory did and in which order.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect } from 'vitest'
import { factory } from '../src/factory.ts'
import type {
  AgentStep,
  AgentStop,
  Comment,
  ExecResult,
  Forge,
  Issue,
  Notification,
  PrComment,
  Sandbox,
  Sandboxes,
  Status,
  Ticket,
  Tracker,
} from '../src/ports.ts'

export const SPEC = 'DEV-269'

/** What the temporary folders hold. */
export interface Layout {
  appKey?: boolean
  config?: Record<string, string>
  sandcastleEnv?: Record<string, string> | null
}

export const CONFIG = {
  GITHUB_APP_ID: '123',
  GITHUB_INSTALLATION_ID: '456',
  LINEAR_API_KEY: 'lin_api_x',
}
export const COMPLETE: Required<Layout> = {
  appKey: true,
  config: CONFIG,
  sandcastleEnv: { CLAUDE_CODE_OAUTH_TOKEN: 'sk-ant-oat-x' },
}

export const TODO: Status = { name: 'Todo', type: 'unstarted' }
export const BACKLOG: Status = { name: 'Backlog', type: 'backlog' }
export const IN_PROGRESS: Status = { name: 'In Progress', type: 'started' }
export const DONE: Status = { name: 'Done', type: 'completed' }
export const CANCELED: Status = { name: 'Canceled', type: 'canceled' }

export const CRITERIA = {
  'AC-1.1': 'Given a spec without `signed-off`, when it runs, then it refuses.',
  'AC-1.2': 'Given an issue without `spec`, when it runs, then it refuses.',
  'AC-2.1': 'Given a page, when it opens, then it shows the Team. (Seen)',
}

export const signedOff: Issue = {
  id: SPEC,
  title: 'Factory spec',
  labels: ['spec', 'signed-off', 'Chore'],
  description: [
    '## User Stories',
    '1. As the maintainer, I want refusals, so that nothing unapproved is built.',
    ...Object.entries(CRITERIA).map(([id, text]) => `   * **${id}** ${text}`),
  ].join('\n'),
}

let nextOrder = 0
/** A takeable ticket of the spec, covering AC-1.1 and AC-1.2, unless `changes` say otherwise. */
export function ticket(id: string, changes: Partial<Ticket> = {}): Ticket {
  return {
    id,
    title: `Ticket ${id}`,
    labels: ['ready-for-agent', 'Chore'],
    description: `## What to build\n\nThe refusals of ${id}.\n\n**Covers:** AC-1.1, AC-1.2`,
    status: TODO,
    blockedBy: [],
    order: nextOrder++,
    branch: `jobanmendpara/${id.toLowerCase()}-the-refusals`,
    url: `https://linear.app/mendpara/issue/${id}`,
    ...changes,
  }
}

/** The frontier as `--dry-run` lists it: the identifiers on its numbered lines, in order. */
export function listed(output: string): string[] {
  return [...output.matchAll(/^\d+\. (\S+)/gm)].map((match) => match[1] ?? '')
}

/** How a sabotage's replay comes out. "suite error": one file fails on an assertion, another fails to load. */
export type ReplayOutcome =
  'caught' | 'load error' | 'suite error' | 'hook error' | 'passes' | 'stays broken'

/** What the fake sandbox and agents do. Anything not named succeeds. */
export interface Script {
  install?: number
  checks?: Partial<Record<'test' | 'typecheck' | 'lint' | 'format:check', number>>
  /** The Reviewer's stdout; by default a passing review of AC-1.1 and AC-1.2. */
  reviewer?: string | string[]
  /** What the Implementer wrote to the mapping file, or null for none. */
  mapping?: string | null
  /** How each criterion's replay comes out; by default every one is caught. */
  replays?: Record<string, ReplayOutcome>
  /** What the Implementer prints. */
  implementer?: string
  /** What each fix round prints, round by round. */
  fixRounds?: string[]
  /** Whether Sandcastle captures no session for the Implementer. */
  noSession?: boolean
  /** The ticket's Linear comments, oldest first. */
  comments?: Comment[]
  /** One ticket's Linear comments, oldest first, in place of `comments`: by ticket ID. */
  commentsOf?: Record<string, Comment[]>
  /** The issues a relation links to each ticket, by ticket ID; none by default. */
  related?: Record<string, Issue[]>
  /** Each PR's conversation comments, by PR number; none by default. */
  prComments?: Record<number, PrComment[]>
  /** Whether GitHub turns down the push for changing workflow files. */
  workflowsRefused?: boolean
  /** The Implementer's commits since origin/main; 1 by default. */
  commits?: number
  /** scripts/wait-for-checks.sh's exit codes, call by call. */
  waits?: number[]
  /** The exit codes for one ticket's PR, call by call, in place of `waits`: by ticket ID. */
  waitsOf?: Record<string, number[]>
  /** How many minutes each wait-for-checks.sh call takes on the clock; none by default. */
  waitMinutes?: number
  /** The files the branch changes since origin/main; none by default. */
  changedFiles?: string[]
  /** What `pnpm accuracy` prints on each checkout; by default a summary naming the checkout. */
  accuracy?: Partial<Record<'base' | 'branch', string>>
  /** Which checkout for `pnpm accuracy` fails, if one does. */
  checkoutFails?: 'base' | 'branch'
  /** The criteria whose sabotage `git apply` turns down. */
  applyFails?: string[]
  /** The failed CI checks' logs, as the Forge reads them after an exit 1. */
  ciLog?: string
  /** How `git rebase origin/main` goes after an exit 4; clean by default. */
  rebase?: 'clean' | 'conflicts'
  /**
   * The session JSONL each agent step hands back, by step name (implementer, reviewer,
   * fix-round-1, …); a list gives each run of that step its own, the last one repeating. A step
   * with none hands back no session.
   */
  sessions?: Record<string, string | string[]>
  /** A Tracker method that throws, as Linear does when it's down or turns a write down. */
  trackerThrows?: string
  /** The files the Reviewer's `pnpm screenshots` left in the sandbox, by path; none by default. */
  screenshots?: Record<string, Buffer>
  /**
   * How agent steps stop short, by step name: each run of that step takes the next entry, and
   * `null` (or none left) means it finishes. A stopped step prints nothing.
   */
  stops?: Record<string, (AgentStop | null)[]>
  /** How many minutes each run of an agent step takes on the clock, by step name. */
  minutes?: Record<string, number>
  /**
   * Where the host dies: the first time the Run reaches this agent step (by name), host command,
   * Tracker or Forge method, it never comes back. The test carries on as the maintainer would,
   * with again().
   */
  crashAt?: string
}

/** A PNG file's bytes: its signature, then `text`, so each fake screenshot is told apart. */
export const png = (text: string) =>
  Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from(text)])

/** A Reviewer's row for a Seen criterion. */
export interface SeenRowInput {
  id: string
  screenshots?: unknown
  matches?: unknown
  judgement?: unknown
}

/** What `git rev-parse HEAD` prints in the fake sandbox: the branch as it was pushed. */
export const PUSHED_HEAD = '0123456789abcdef0123456789abcdef01234567'

/** The commit `git merge-base origin/main HEAD` gives in the fake sandbox. */
export const BASE_COMMIT = 'b45e0000c0ffee'

/** What `pnpm accuracy` prints: its run lines, its summary, and the report it wrote. */
export const accuracyOutput = (checkout: string, passed: number) =>
  [
    `PASS sun-charizard moves (jpeg): 1200 in, 300 out, $0.01, 4 s on ${checkout}`,
    `Reading accuracy, claude-haiku-5-5: ${passed} of 4 passed, $0.04 in all`,
    `  PASS  sun-charizard moves (jpeg)    0 differences  on ${checkout}`,
    `Report: /home/agent/repo/apps/api/.accuracy/${checkout}.json`,
  ].join('\n')

/** One assistant message's usage, as a session JSONL line records it. */
export interface Usage {
  input?: number
  output?: number
  cacheRead?: number
  cacheWrite5m?: number
  cacheWrite1h?: number
}

let blocks = 0
/**
 * A line of a Claude Code session JSONL: one content block of the API message `id`. A message
 * with several blocks is written as several lines, each repeating the message's usage.
 */
export function sessionLine(id: string, model: string, usage: Usage): string {
  const { input = 0, output = 0, cacheRead = 0, cacheWrite5m = 0, cacheWrite1h = 0 } = usage
  return JSON.stringify({
    type: 'assistant',
    uuid: `${id}-${blocks++}`,
    message: {
      id,
      model,
      role: 'assistant',
      usage: {
        input_tokens: input,
        output_tokens: output,
        cache_read_input_tokens: cacheRead,
        cache_creation_input_tokens: cacheWrite5m + cacheWrite1h,
        cache_creation: {
          ephemeral_5m_input_tokens: cacheWrite5m,
          ephemeral_1h_input_tokens: cacheWrite1h,
        },
      },
    },
  })
}

/** A session JSONL from its lines, with the user and system lines a real one holds between. */
export const session = (...lines: string[]) =>
  [
    JSON.stringify({ type: 'user', uuid: 'u', message: { role: 'user', content: 'Go.' } }),
    ...lines,
    JSON.stringify({ type: 'system', uuid: 's', content: 'done' }),
  ].join('\n') + '\n'

/** A sabotage patch whose text names its criterion, so the fake sandbox knows which one is applied. */
export const sabotageOf = (id: string) =>
  `--- a/x.ts\n+++ b/x.ts\n@@ -1 +1 @@\n-ok\n+broken ${id}\n`
export const testCommandOf = (id: string) =>
  `pnpm --filter @myvgc/core exec vitest run test/${id}.test.ts`

export function review(
  verdict: 'pass' | 'fail' = 'pass',
  ids = ['AC-1.1', 'AC-1.2'],
  findings: unknown[] = [],
  seen: SeenRowInput[] = [],
): string {
  const criteria = [
    ...ids.map((id) => ({
      id,
      kind: 'tested',
      test: `test/${id}.test.ts › ${id}`,
      testCommand: testCommandOf(id),
      sabotagePatch: sabotageOf(id),
    })),
    ...seen.map((row) => ({ kind: 'seen', test: '/teams at both widths', ...row })),
  ]
  return `Reviewed.\n<review>${JSON.stringify({ verdict, criteria, findings })}</review>`
}

const vitestReport = (outcome: ReplayOutcome) =>
  JSON.stringify(
    outcome === 'hook error'
      ? {
          numFailedTests: 1,
          testResults: [
            {
              status: 'failed',
              message: 'Error: afterAll hook threw',
              assertionResults: [
                { status: 'failed', failureMessages: ['AssertionError: expected 1 to be 2'] },
              ],
            },
          ],
        }
      : outcome === 'suite error'
        ? {
            numFailedTests: 1,
            testResults: [
              {
                status: 'failed',
                message: '',
                assertionResults: [
                  { status: 'failed', failureMessages: ['AssertionError: expected 1 to be 2'] },
                ],
              },
              { status: 'failed', message: 'Failed to load y.ts', assertionResults: [] },
            ],
          }
        : outcome === 'caught' || outcome === 'stays broken'
          ? {
              numFailedTests: 1,
              testResults: [
                {
                  status: 'failed',
                  message: '',
                  assertionResults: [
                    { status: 'failed', failureMessages: ['AssertionError: expected 1 to be 2'] },
                  ],
                },
              ],
            }
          : outcome === 'load error'
            ? {
                numFailedTests: 0,
                testResults: [
                  { status: 'failed', message: 'Failed to load x.ts', assertionResults: [] },
                ],
              }
            : {
                numFailedTests: 0,
                testResults: [{ status: 'passed', message: '', assertionResults: [] }],
              },
  )

const folders: string[] = []
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

function envFile(values: Record<string, string>): string {
  return Object.entries(values)
    .map(([key, value]) => `${key}=${value}\n`)
    .join('')
}

/** One thing the factory did through a port. */
export type Event =
  | { port: 'tracker'; method: string; args: unknown[] }
  | {
      port: 'forge'
      method: string
      args: unknown[]
      /** For waitForChecks: the branch of the PR it waits on. */
      branch?: string
      /** The installation token the call was made with. */
      token?: string
    }
  | { port: 'sandboxes'; method: 'create'; options: Parameters<Sandboxes['create']>[0] }
  | {
      port: 'sandbox'
      method: 'exec'
      command: string
      stdin?: string
      env?: Record<string, string>
      /** What the sandbox had checked out: the branch, or the commit a detached checkout named. */
      checkout: string
      /** The ticket's branch the sandbox was made on. */
      branch: string
    }
  | {
      port: 'sandbox'
      method: 'runAgent'
      step: AgentStep
      branch: string
      /** When it started. */
      at: Date
    }
  | { port: 'sandbox'; method: 'close'; branch: string }
  | { port: 'notifier'; method: 'notify'; notification: Notification }
  | { port: 'clock'; method: 'sleep'; ms: number; at: Date }
  | { port: 'github'; method: 'mintToken'; token: string; at: Date }

export const WORKTREE = '/host/repo/.sandcastle/worktrees/ticket'
export const NOW = new Date(2026, 10, 27, 14, 5)
export const RUN_ID = `2026-11-27-1405-${SPEC}`

/** How long the fake GitHub's installation tokens last: an hour, as GitHub's do. */
export const TOKEN_LIFETIME_MS = 60 * 60_000

/** The host process of the first Run; each again() is a new process, one higher. */
export const FIRST_PID = 1000

/**
 * A step a test holds open: the first port call `match` picks waits, once it is made, until the
 * test calls `release()`. So a test can settle the Run (start's `settle()`) and look at it
 * part-way through, as with two tickets in flight at once, without real time passing.
 */
export interface Hold {
  match: (event: Event) => boolean
  release: () => void
  /** Whether the hold has caught its call: each hold catches one. */
  caught: boolean
  /** Catches the call; the call waits on what it returns. */
  catch: () => Promise<void>
}

export function hold(match: (event: Event) => boolean): Hold {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  const held: Hold = {
    match,
    release,
    caught: false,
    catch: () => {
      held.caught = true
      return released
    },
  }
  return held
}

export interface Options {
  layout?: Layout
  tickets?: Ticket[]
  script?: Script
  /** Steps to hold open until the test releases them. */
  holds?: Hold[]
}

/** Lays out the folders, runs factory() and records what it did. */
export async function run(args: string[], issues: Issue[], options: Options = {}) {
  return start(args, issues, options).done()
}

/** What a later command in the same checkout changes: by default the same arguments and tickets. */
export interface Again {
  args?: string[]
  /** The issues Linear holds besides the tickets, such as the spec. */
  issues?: Issue[]
  tickets?: Ticket[]
  script?: Script
  /** Whether the earlier Run's host process is still alive; it died by default. */
  earlierAlive?: boolean
}

/** A comment the factory wrote to Linear, on the issue `issue`. */
interface LinearComment extends Comment {
  issue: string
}

/** The checkout and Linear a later command finds, after an earlier one's host died. */
interface Earlier {
  repoDir: string
  configDir: string
  /** The comments the factory wrote to Linear, which Linear keeps, each with its issue. */
  comments: LinearComment[]
  pid: number
  /** Where the clock had got to. */
  time: number
  earlierAlive: boolean
}

/**
 * Starts factory() the way run() does, without waiting for it: `events` and `lines` grow as it
 * goes, and `settle()` waits until it can go no further without a held step. `done()` settles it
 * and gives what run() returns, failing when the Run stalled, as a deadlock would, rather than
 * waiting on it for ever.
 */
export function start(args: string[], issues: Issue[], options: Options = {}, earlier?: Earlier) {
  const { layout = {}, tickets = [], script = {}, holds = [] } = options
  const { repoDir, configDir } = earlier ?? layOut(layout)
  const comments: LinearComment[] = earlier?.comments ?? []
  const pid = earlier ? earlier.pid + 1 : FIRST_PID
  const isAlive = (other: number) =>
    other === pid || (earlier?.earlierAlive === true && other === earlier.pid)

  const events: Event[] = []
  // A second passes between one reading of the clock and the next, so the Run's times differ.
  // Sleeping, and an agent step's scripted minutes, move it on further. A later command comes an
  // hour after the host died.
  let time = earlier ? earlier.time + 60 * 60_000 : NOW.getTime()
  const clock = {
    now: () => new Date((time += 1000) - 1000),
    async sleep(ms: number) {
      events.push({ port: 'clock', method: 'sleep', ms, at: new Date(time) })
      time += ms
    },
  }
  // Where the host dies: that call, and any call after it, never returns, so no ticket's turn goes
  // any further.
  let crashed = false
  const dies = async (at: string) => {
    if (!crashed && script.crashAt !== at) return
    crashed = true
    await new Promise(() => {})
  }
  /** Records a port call, and holds it open when a hold picks it. */
  const note = async (event: Event) => {
    events.push(event)
    const held = holds.find((candidate) => !candidate.caught && candidate.match(event))
    if (held) await held.catch()
  }

  // Linear as the factory leaves it: a ticket's status and Agent label follow what the factory
  // writes, and a blocker's status is that ticket's own, so reading the tickets again shows them.
  // Nothing else changes it: Linear closing a ticket when its PR merges is outside the factory.
  const linear = new Map(tickets.map((each) => [each.id, structuredClone(each)]))
  const subIssues = () =>
    [...linear.values()].map((each) => ({
      ...structuredClone(each),
      blockedBy: each.blockedBy.map((blocker) => {
        const status = linear.get(blocker.id)?.status
        return status ? { id: blocker.id, status: { ...status } } : { ...blocker }
      }),
    }))
  // Records every call, including to methods later tickets add to the Tracker, so "reads the spec
  // and nothing else" keeps meaning something as the port grows.
  const tracker = new Proxy({} as Tracker, {
    get:
      (_, method: string) =>
      async (...callArgs: unknown[]) => {
        await note({ port: 'tracker', method, args: callArgs })
        if (method === script.trackerThrows) throw new Error(`Linear answered 500 to ${method}`)
        // Linear keeps what the factory wrote, so a later command in the checkout reads it.
        if (method === 'comment') {
          comments.push({
            issue: String(callArgs[0]),
            body: String(callArgs[1]),
            createdAt: new Date(time).toISOString(),
          })
        }
        await dies(method)
        if (method === 'getIssue') return issues.find((issue) => issue.id === callArgs[0]) ?? null
        if (method === 'getSubIssues') return callArgs[0] === SPEC ? subIssues() : []
        if (method === 'getComments') {
          const id = String(callArgs[0])
          return [
            ...(script.commentsOf?.[id] ?? script.comments ?? []),
            ...comments
              .filter((comment) => comment.issue === id)
              .map(({ body, createdAt }) => ({ body, createdAt })),
          ].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        }
        if (method === 'getRelatedIssues') return script.related?.[String(callArgs[0])] ?? []
        if (method === 'createIssue') {
          return { id: 'DEV-900', url: 'https://linear.app/mendpara/issue/DEV-900' }
        }
        const changed = linear.get(String(callArgs[0]))
        if (method === 'setStatus' && changed) {
          const name = callArgs[1] as Status['name']
          changed.status = { name, type: name === 'Todo' ? 'unstarted' : 'started' }
        }
        if (method === 'setAgentLabel' && changed) {
          changed.labels = [
            ...changed.labels.filter(
              (label) => !['ready-for-agent', 'needs-human'].includes(label),
            ),
            String(callArgs[1]),
          ]
        }
      },
  })

  const waits = [...(script.waits ?? [0])]
  const waitsOf = new Map(
    Object.entries(script.waitsOf ?? {}).map(([id, codes]) => [id, [...codes]]),
  )
  let nextPr = 41
  // One PR per branch, as on GitHub: opening it again brings the open one up to date.
  const prs = new Map<string, number>()
  let minted = 0
  const mintToken = async () => {
    const token = `token-${pid}-${++minted}`
    events.push({ port: 'github', method: 'mintToken', token, at: new Date(time) })
    return { token, expiresAt: new Date(time + TOKEN_LIFETIME_MS) }
  }
  let token: () => Promise<string> = async () => ''
  /** Records a GitHub call with the token the Forge asked for just before making it. */
  const call = async (event: Extract<Event, { port: 'forge' }>) => {
    await note({ ...event, token: await token() })
    await dies(event.method)
  }
  const forge: Forge = {
    // Asked with the App's own JWT, as the real one is, so it needs no installation token.
    async botIdentity() {
      await note({ port: 'forge', method: 'botIdentity', args: [] })
      return {
        name: 'myvgc-factory[bot]',
        email: '999+myvgc-factory[bot]@users.noreply.github.com',
      }
    },
    async push(cwd, branch, options) {
      await call({
        port: 'forge',
        method: 'push',
        args: options ? [cwd, branch, options] : [cwd, branch],
      })
      return script.workflowsRefused ? 'workflows refused' : 'pushed'
    },
    async openPr(pr) {
      await call({ port: 'forge', method: 'openPr', args: [pr] })
      const number = prs.get(pr.branch) ?? (nextPr += 1)
      prs.set(pr.branch, number)
      return { number, url: `https://github.com/o/r/pull/${number}` }
    },
    async failedCheckLogs(pr) {
      await call({ port: 'forge', method: 'failedCheckLogs', args: [pr] })
      return (
        script.ciLog ?? 'check: FAIL test/a.test.ts > refuses\nAssertionError: expected 1 to be 2'
      )
    },
    maintainer() {
      return 'jobanmendpara'
    },
    async commentOnPr(pr, body) {
      await call({ port: 'forge', method: 'commentOnPr', args: [pr, body] })
    },
    async queueAutoMerge(pr) {
      await call({ port: 'forge', method: 'queueAutoMerge', args: [pr] })
    },
    async waitForChecks(pr) {
      const branch = [...prs].find(([, number]) => number === pr)?.[0]
      await call({ port: 'forge', method: 'waitForChecks', args: [pr], branch })
      time += (script.waitMinutes ?? 0) * 60_000
      const own = waitsOf.get(tickets.find((each) => each.branch === branch)?.id ?? '')
      return (own ? own.shift() : waits.shift()) ?? 0
    },
    async pushFiles(branch, files) {
      await call({ port: 'forge', method: 'pushFiles', args: [branch, files] })
      return files.map(({ path }) => `https://raw.githubusercontent.com/o/r/${branch}/${path}`)
    },
    async prComments(pr) {
      await call({ port: 'forge', method: 'prComments', args: [pr] })
      return script.prComments?.[pr] ?? []
    },
  }

  const sandboxes: Sandboxes = {
    async create(options) {
      await note({ port: 'sandboxes', method: 'create', options })
      return fakeSandbox(script, note, options.branch, {
        dies,
        advance: (minutes) => {
          time += minutes * 60_000
        },
        time: () => new Date(time),
      })
    },
  }

  const lines: string[] = []
  // What factory() threw, if it did: a test of a crash still reads what it printed and wrote.
  let thrown: unknown
  const finished = factory(args, {
    repoDir,
    configDir,
    tracker: () => tracker,
    mintToken,
    forge: (_, current) => {
      token = current
      return forge
    },
    sandboxes,
    notifier: {
      async notify(notification) {
        await note({ port: 'notifier', method: 'notify', notification })
      },
    },
    clock,
    pid,
    isAlive,
    print: (line) => lines.push(line),
  })
    .catch((error: unknown) => {
      thrown = error
      return null
    })
    .then((code) => result(code))
  const result = (code: number | null): Result => ({
    code,
    thrown,
    crashed,
    output: lines.join('\n'),
    lines,
    events,
    trackerCalls: events
      .filter((event) => event.port === 'tracker')
      .map((event) => `${event.method} ${event.args.join(' ')}`),
    notifications: events.flatMap((event) =>
      event.port === 'notifier' ? [event.notification] : [],
    ),
    repoDir,
    // The Run it says it works, or the first command's.
    runDir: join(
      repoDir,
      '.factory',
      'runs',
      lines.map((line) => /^Run (\S+): working /.exec(line)?.[1]).find(Boolean) ?? RUN_ID,
    ),
    again: (next: Again = {}) =>
      start(
        next.args ?? args,
        next.issues ?? issues,
        { ...options, tickets: next.tickets ?? tickets, script: next.script ?? {}, holds: [] },
        { repoDir, configDir, comments, pid, time, earlierAlive: next.earlierAlive ?? false },
      ).done(),
  })
  /** Waits until the Run can go no further: it has finished, or only held steps keep it going. */
  const settle = async () => {
    let seen = -1
    let quiet = 0
    while (quiet < 5) {
      await new Promise((resolve) => setImmediate(resolve))
      quiet = events.length === seen ? quiet + 1 : 0
      seen = events.length
    }
  }
  let ended = false
  void finished.then(() => (ended = true))
  const done = async (): Promise<Result> => {
    await settle()
    // A host that died never ends its Run: what it did so far is the result.
    if (crashed && !ended) return result(null)
    expect(ended, 'the Run stalled: it has nothing left to do, yet it has not ended').toBe(true)
    return finished
  }
  return { events, lines, finished, settle, done, ended: () => ended }
}

export interface Result {
  /** The exit code, or null when factory() threw or the host died. */
  code: number | null
  thrown: unknown
  /** Whether the host died where the script said, leaving the Run unfinished. */
  crashed: boolean
  output: string
  lines: string[]
  events: Event[]
  trackerCalls: string[]
  /** What the maintainer was told, in order. */
  notifications: Notification[]
  repoDir: string
  runDir: string
  /**
   * Runs the factory again in the same checkout, as a new host process, as the maintainer does
   * after the host died.
   */
  again: (next?: Again) => Promise<Result>
}

/** Makes the checkout and the maintainer's config folder, with what `layout` says they hold. */
function layOut(layout: Layout): { repoDir: string; configDir: string } {
  const { appKey, config, sandcastleEnv } = { ...COMPLETE, ...layout }
  const root = mkdtempSync(join(tmpdir(), 'factory-'))
  folders.push(root)
  const repoDir = join(root, 'repo')
  const configDir = join(root, 'config')
  mkdirSync(join(repoDir, '.sandcastle'), { recursive: true })
  mkdirSync(configDir)
  if (appKey) writeFileSync(join(configDir, 'app.pem'), '-----BEGIN RSA PRIVATE KEY-----\n')
  if (Object.keys(config).length > 0) writeFileSync(join(configDir, 'config.env'), envFile(config))
  if (sandcastleEnv) writeFileSync(join(repoDir, '.sandcastle', '.env'), envFile(sandcastleEnv))
  writeWorkspace(repoDir)
  return { repoDir, configDir }
}

/** A small workspace: @myvgc/api depends on @myvgc/core. */
function writeWorkspace(repoDir: string) {
  writeFileSync(join(repoDir, 'pnpm-workspace.yaml'), 'packages:\n  - apps/*\n  - packages/*\n')
  for (const [folder, manifest] of [
    ['packages/core', { name: '@myvgc/core' }],
    ['apps/api', { name: '@myvgc/api', dependencies: { '@myvgc/core': 'workspace:*', hono: '4' } }],
  ] as const) {
    mkdirSync(join(repoDir, folder), { recursive: true })
    writeFileSync(join(repoDir, folder, 'package.json'), JSON.stringify(manifest))
  }
}

function fakeSandbox(
  script: Script,
  note: (event: Event) => Promise<void>,
  branch: string,
  host: {
    dies: (at: string) => Promise<void>
    advance: (minutes: number) => void
    time: () => Date
  },
): Sandbox {
  /** The criterion whose sabotage is applied, if any. */
  let sabotaged: string | null = null
  let reviewers = 0
  let checkout = 'branch'
  /** How many times each agent step has run, to hand each its own session. */
  const sessionRuns: Record<string, number> = {}
  const ok = (stdout = ''): ExecResult => ({ exitCode: 0, stdout, stderr: '' })
  const exit = (exitCode: number, stdout = ''): ExecResult => ({ exitCode, stdout, stderr: '' })
  const outcomeOf = (id: string): ReplayOutcome => script.replays?.[id] ?? 'caught'
  return {
    worktreePath: WORKTREE,
    async exec(command, options) {
      await note({
        port: 'sandbox',
        method: 'exec',
        command,
        stdin: options?.stdin,
        env: options?.env,
        checkout,
        branch,
      })
      await host.dies(command)
      if (command === 'git status --porcelain') {
        return ok(script.stops ? ' M src/a.ts\n' : '')
      }
      if (command.includes('pnpm install')) return exit(script.install ?? 0)
      // Sandcastle's exec returns text, so a screenshot comes out base64-encoded.
      const shot = /^base64 -w 0 -- '([^']+)'$/.exec(command)?.[1]
      if (shot !== undefined) {
        const bytes = script.screenshots?.[shot]
        return bytes ? ok(bytes.toString('base64')) : exit(1)
      }
      if (command === 'git diff --name-only origin/main...HEAD') {
        return ok((script.changedFiles ?? []).map((file) => `${file}\n`).join(''))
      }
      if (command === 'git merge-base origin/main HEAD') return ok(`${BASE_COMMIT}\n`)
      const detached = /^git checkout --detach (\S+)$/.exec(command)?.[1]
      if (detached) {
        if (script.checkoutFails === 'base') return exit(1)
        checkout = detached
        return ok()
      }
      if (command === `git checkout ${branch}`) {
        if (script.checkoutFails === 'branch') return exit(1)
        checkout = 'branch'
        return ok()
      }
      if (command === 'pnpm accuracy') {
        const which = checkout === 'branch' ? 'branch' : 'base'
        return ok(script.accuracy?.[which] ?? accuracyOutput(checkout, which === 'base' ? 3 : 4))
      }
      if (command === 'git rev-list --count origin/main..HEAD')
        return ok(`${script.commits ?? 1}\n`)
      if (command === 'git rev-parse HEAD') return ok(`${PUSHED_HEAD}\n`)
      if (command === 'git rebase origin/main') {
        return script.rebase === 'conflicts'
          ? exit(1, 'CONFLICT (content): Merge conflict in src/a.ts')
          : ok()
      }
      const check = /^pnpm (test|typecheck|lint|format:check)$/.exec(command)?.[1]
      if (check) {
        const code = script.checks?.[check as keyof Script['checks'] & string] ?? 0
        return exit(code, `pnpm ${check} output`)
      }
      if (command.startsWith('git apply')) {
        const id = /broken (AC-\d+\.\d+)/.exec(options?.stdin ?? '')?.[1] ?? null
        if (id && script.applyFails?.includes(id)) {
          return { exitCode: 1, stdout: '', stderr: 'error: patch failed: src/a.ts:3\n' }
        }
        sabotaged = id
        return ok()
      }
      if (command.startsWith('git checkout -- .')) {
        const undone = sabotaged
        sabotaged = null
        return undone && outcomeOf(undone) === 'stays broken' ? ok('still broken') : ok()
      }
      if (command.includes('replay.json') && command.startsWith('cat ')) {
        return ok(sabotaged ? vitestReport(outcomeOf(sabotaged)) : vitestReport('passes'))
      }
      if (command.startsWith('cat ') && command.includes('mapping.md')) {
        const mapping =
          script.mapping === undefined ? '| AC-1.1 | test/a.test.ts | refuses |' : script.mapping
        return mapping === null ? exit(1) : ok(mapping)
      }
      const replayed = /vitest run test\/(AC-\d+\.\d+)\.test\.ts$/.exec(command)?.[1]
      if (replayed) {
        // The test re-run once the sabotage is undone.
        return exit(outcomeOf(replayed) === 'stays broken' ? 1 : 0)
      }
      return ok()
    },
    async runAgent(step) {
      await note({ port: 'sandbox', method: 'runAgent', step, branch, at: host.time() })
      await host.dies(step.name)
      host.advance(script.minutes?.[step.name] ?? 0)
      const runs = sessionRuns[step.name] ?? 0
      sessionRuns[step.name] = runs + 1
      const stopped = script.stops?.[step.name]?.[runs] ?? undefined
      const answer = answerOf(step, stopped !== undefined)
      const sessions = [script.sessions?.[step.name] ?? []].flat()
      const text = sessions[Math.min(runs, sessions.length - 1)]
      return {
        ...answer,
        ...(text === undefined ? {} : { session: text }),
        ...(stopped ? { stdout: '', stopped } : {}),
      }
    },
    async close() {
      await note({ port: 'sandbox', method: 'close', branch })
    },
  }
  function answerOf(step: AgentStep, stopped: boolean): { stdout: string; sessionId?: string } {
    if (step.name === 'reviewer') {
      // A stopped Reviewer gave no answer: the next one still gets the next scripted answer.
      if (stopped) return { stdout: '', sessionId: step.resumeSession ?? 'reviewer-session' }
      // A list gives each Reviewer its own answer, the last one repeating.
      const answers = [script.reviewer ?? review()].flat()
      const answer = answers[Math.min(reviewers++, answers.length - 1)] ?? review()
      return { stdout: answer, sessionId: `reviewer-session-${reviewers}` }
    }
    if (step.name.startsWith('fix-round-')) {
      const answer = script.fixRounds?.[Number(step.name.slice('fix-round-'.length)) - 1]
      return { stdout: answer ?? 'Fixed.', sessionId: step.resumeSession }
    }
    // A resumed Implementer, as after a usage limit, goes on in the session it was given.
    if (step.resumeSession) {
      return { stdout: script.implementer ?? 'Implemented.', sessionId: step.resumeSession }
    }
    return {
      stdout: script.implementer ?? 'Implemented.',
      sessionId: script.noSession ? undefined : 'implementer-session',
    }
  }
}
