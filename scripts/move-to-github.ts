// The move script for DEV-332: checks that every open MyVGC issue in Linear has a matching GitHub
// copy. It plans from two snapshots (Linear, read-only; GitHub, read through the maintainer's
// `gh` login), then applies the plan. This ticket (DEV-337) only plans and reports, and the
// command line below only ever runs check-only: it changes nothing in either place.
//
//   node scripts/move-to-github.ts --check-only --linear <linear-snapshot.json>
//
// The Linear snapshot is a JSON array of LinearIssue (below), for example the open issues of the
// MyVGC project as the Linear MCP lists them, each with the number of the GitHub issue its
// attachment links to as `githubNumber`. Exits 0 when every copy matches, 1 when there are
// findings, 2 on a usage error.
//
// Extending it (DEV-338): add a variant to `Action` and have `planMove` push it onto `actions`
// from a new `plan*` step, then give `GithubClient.run` a case for it. `findings` stay read-only
// reports and never reach the client.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const SKIPPED_PROJECT = 'Puffin'

export interface LinearIssue {
  /** The Linear identifier, such as `DEV-31`. */
  id: string
  title: string
  description: string | null
  labels: string[]
  /** The Linear identifier of the parent issue. */
  parentId: string | null
  project: string
  /** Linear's status type: backlog, unstarted, started, completed or canceled. */
  statusType: string
  /** The number of the GitHub copy, from the issue's GitHub attachment. */
  githubNumber: number | null
}

export interface GithubIssue {
  number: number
  title: string
  body: string
  labels: string[]
  parentNumber: number | null
}

export type Finding =
  | { kind: 'missing-copy'; issue: string; title: string }
  | {
      kind: 'differs'
      issue: string
      copy: number
      field: 'title' | 'description' | 'labels' | 'parent'
      linear: string | string[] | number | null
      github: string | string[] | number | null
    }

/** A change to make. DEV-337 plans none; DEV-338 adds statuses, labels and links here. */
export interface Action {
  kind: string
}

export interface Plan {
  /** Read-only reports. */
  findings: Finding[]
  /** Changes for the apply step. */
  actions: Action[]
}

/** What the apply step needs from GitHub. Tests pass a fake; the real one is added with DEV-338. */
export interface GithubClient {
  run(action: Action): Promise<void>
}

const text = (s: string | null) => (s ?? '').replace(/\r\n/g, '\n').trim()
const labelSet = (labels: string[]) => [...new Set(labels.map((l) => l.toLowerCase()))].sort()
const isOpen = (issue: LinearIssue) =>
  issue.statusType !== 'completed' && issue.statusType !== 'canceled'

/** Pure: Linear snapshot and GitHub snapshot in, plan out. Puffin issues never appear. */
export function planMove(linear: LinearIssue[], github: GithubIssue[]): Plan {
  const copies = new Map(github.map((g) => [g.number, g]))
  const numberOf = new Map(linear.map((l) => [l.id, l.githubNumber]))
  const findings: Finding[] = []

  for (const issue of linear) {
    if (issue.project === SKIPPED_PROJECT || !isOpen(issue)) continue
    const copy = issue.githubNumber === null ? undefined : copies.get(issue.githubNumber)
    if (!copy) {
      findings.push({ kind: 'missing-copy', issue: issue.id, title: issue.title })
      continue
    }
    const differs = (
      field: 'title' | 'description' | 'labels' | 'parent',
      linearValue: string | string[] | number | null,
      githubValue: string | string[] | number | null,
    ) =>
      findings.push({
        kind: 'differs',
        issue: issue.id,
        copy: copy.number,
        field,
        linear: linearValue,
        github: githubValue,
      })

    if (text(issue.title) !== text(copy.title)) differs('title', issue.title, copy.title)
    if (text(issue.description) !== text(copy.body)) {
      differs('description', text(issue.description), text(copy.body))
    }
    if (labelSet(issue.labels).join('\n') !== labelSet(copy.labels).join('\n')) {
      differs('labels', issue.labels, copy.labels)
    }
    const parent = issue.parentId === null ? null : (numberOf.get(issue.parentId) ?? null)
    if (parent !== copy.parentNumber) differs('parent', parent, copy.parentNumber)
  }
  return { findings, actions: [] }
}

export function formatPlan(plan: Plan): string {
  if (plan.findings.length === 0) {
    return 'Check passed: every open MyVGC issue has a matching copy on GitHub.'
  }
  const lines = plan.findings.map((f) =>
    f.kind === 'missing-copy'
      ? `${f.issue} "${f.title}": no GitHub copy`
      : `${f.issue} (#${f.copy}): ${f.field} differs\n    Linear: ${JSON.stringify(f.linear)}\n    GitHub: ${JSON.stringify(f.github)}`,
  )
  return `${plan.findings.length} finding(s):\n${lines.join('\n')}`
}

/** Runs the plan's actions through the client, in order; returns how many ran. Findings never do. */
export async function applyPlan(
  plan: Plan,
  client: GithubClient,
  options: { checkOnly: boolean },
): Promise<number> {
  if (options.checkOnly) return 0
  for (const action of plan.actions) await client.run(action)
  return plan.actions.length
}

// --- Command line (read-only; not covered by tests, which never reach GitHub) ---

const GITHUB_QUERY = `query($endCursor: String) {
  repository(owner: "jobanmendpara", name: "myvgc") {
    issues(states: OPEN, first: 100, after: $endCursor) {
      pageInfo { hasNextPage endCursor }
      nodes { number title body labels(first: 50) { nodes { name } } parent { number } }
    }
  }
}`

interface GraphqlIssue {
  number: number
  title: string
  body: string
  labels: { nodes: { name: string }[] }
  parent: { number: number } | null
}

function readGithubIssues(): GithubIssue[] {
  // `gh api graphql --paginate` prints one JSON document per page.
  const out = execFileSync('gh', ['api', 'graphql', '--paginate', '-f', `query=${GITHUB_QUERY}`], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
  const pages = out
    .replace(/}\s*{/g, '}\n{')
    .split('\n')
    .filter((l) => l.trim())
  return pages.flatMap((page) =>
    (JSON.parse(page).data.repository.issues.nodes as GraphqlIssue[]).map((n) => ({
      number: n.number,
      title: n.title,
      body: n.body,
      labels: n.labels.nodes.map((l) => l.name),
      parentNumber: n.parent?.number ?? null,
    })),
  )
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const file = args[args.indexOf('--linear') + 1]
  if (!args.includes('--check-only') || !args.includes('--linear') || !file) {
    console.error(
      'Usage: node scripts/move-to-github.ts --check-only --linear <linear-snapshot.json>',
    )
    process.exit(2)
  }
  const plan = planMove(JSON.parse(readFileSync(file, 'utf8')) as LinearIssue[], readGithubIssues())
  console.log(formatPlan(plan))
  process.exit(plan.findings.length ? 1 : 0)
}
