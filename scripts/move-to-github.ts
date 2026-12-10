// The move script for DEV-332. It plans from two snapshots (Linear, read-only; GitHub, read through
// the maintainer's `gh` login), then applies the plan.
//
// Planning has two kinds of output. `findings` are read-only reports: a Linear issue with no GitHub
// copy, or a copy whose title, labels or parent differ (DEV-337). `warnings` are read-only too but
// never block `--apply`: a copy whose description differs (the GitHub copy is already the record, and
// Linear's markup renders differently there, so the text is noise). `actions` are changes
// the apply step makes (DEV-338): each copy's GitHub status, the Agent labels, the blocked-by and
// "Relates to" links, and the tidy-up of the repo's labels. Running the script a second time plans
// no actions. It never edits titles, descriptions or parents, so a difference in title or parent stays
// a finding.
//
//   node scripts/move-to-github.ts --check-only --linear <linear-snapshot.json>   (changes nothing)
//   node scripts/move-to-github.ts --apply --linear <linear-snapshot.json>        (cutover day)
//
// Make the snapshot with `LINEAR_API_KEY=... node scripts/export-linear-snapshot.ts > linear.json`.
//
// The Linear snapshot is a JSON array of LinearIssue (below), for example the open issues of the
// MyVGC project as the Linear MCP lists them, each with its status, its blocked-by and related
// issues, and the number of the GitHub issue its attachment links to as `githubNumber`. Exits 0 when
// every copy matches, 1 when there are findings (nothing is applied then), 2 on a usage error.
//
// Extending it: add a variant to `Action`, push it from a `plan*` step in `planMove`, and give
// `GithubClient.run` (see `ghClient`) a case for it.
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
  /** Linear's status name, such as `In Review`. */
  status: string
  /** Linear's status type: backlog, unstarted, started, completed, canceled or duplicate. */
  statusType: string
  /** The Linear identifiers of the issues that block this one. */
  blockedBy: string[]
  /** The Linear identifiers of the issues related to this one. */
  related: string[]
  /** The number of the GitHub copy, from the issue's GitHub attachment. */
  githubNumber: number | null
}

export interface GithubIssue {
  number: number
  title: string
  body: string
  labels: string[]
  parentNumber: number | null
  /** GitHub's issue status, such as `In progress`; null when it has none. */
  status: string | null
  /** The numbers of the issues that block this one. */
  blockedBy: number[]
  /** The numbers of the issues linked with "Relates to". */
  relatesTo: number[]
}

export type Finding =
  | { kind: 'missing-copy'; issue: string; title: string }
  | {
      kind: 'differs'
      issue: string
      copy: number
      field: 'title' | 'labels' | 'parent'
      linear: string | string[] | number | null
      github: string | string[] | number | null
    }

/** A report that never blocks `--apply`. */
export interface Warning {
  kind: 'description-differs'
  issue: string
  copy: number
  linear: string
  github: string
}

/** A change to make. */
export type Action =
  | { kind: 'create-label'; name: string }
  | { kind: 'rename-label'; from: string; to: string }
  | { kind: 'delete-label'; name: string }
  | { kind: 'add-label'; copy: number; label: string }
  | { kind: 'set-status'; copy: number; status: string }
  | { kind: 'add-blocked-by'; copy: number; blockedBy: number }
  | { kind: 'add-relates-to'; copy: number; relatesTo: number }

export interface Plan {
  /** Read-only reports that block `--apply`. */
  findings: Finding[]
  /** Read-only reports that don't. */
  warnings: Warning[]
  /** Changes for the apply step. */
  actions: Action[]
}

/** What the apply step needs from GitHub. Tests pass a fake; `ghClient` is the real one. */
export interface GithubClient {
  run(action: Action): Promise<void>
}

const text = (s: string | null) => (s ?? '').replace(/\r\n/g, '\n').trim()
const labelSet = (labels: string[]) => [...new Set(labels.map((l) => l.toLowerCase()))].sort()
const isOpen = (issue: LinearIssue) =>
  issue.statusType !== 'completed' &&
  issue.statusType !== 'canceled' &&
  issue.statusType !== 'duplicate'

const AGENT_LABELS = ['ready-for-agent', 'ready-for-human', 'needs-info', 'needs-triage']
/** Created when the repo lacks them, even if no issue carries them yet. */
const LABELS_TO_CREATE = ['needs-info', 'needs-triage']
const DEFAULT_LABELS = [
  'accessibility',
  'documentation',
  'duplicate',
  'enhancement',
  'good first issue',
  'help wanted',
  'invalid',
  'question',
  'wontfix',
]

/** GitHub's issue status for a Linear status, or null when the issue is left as it is. */
function githubStatus(issue: LinearIssue): string | null {
  switch (issue.statusType) {
    case 'backlog':
      return 'Backlog'
    case 'unstarted':
      return 'Todo'
    case 'started':
      return /review/i.test(issue.status) ? 'In review' : 'In progress'
    case 'canceled':
      return 'Not planned'
    default:
      return null
  }
}

/** Pure: Linear snapshot, GitHub snapshot and the repo's labels in, plan out. Puffin issues never appear. */
export function planMove(linear: LinearIssue[], github: GithubIssue[], repoLabels: string[]): Plan {
  const copies = new Map(github.map((g) => [g.number, g]))
  const numberOf = new Map(linear.map((l) => [l.id, l.githubNumber]))
  const findings: Finding[] = []
  const warnings: Warning[] = []
  const labelActions = planRepoLabels(repoLabels)
  const issueActions: Action[] = []
  /** Open, non-Puffin issues with a copy: the only ones that links join. */
  const linkable = new Map<string, GithubIssue>()
  const created = new Set(labelActions.flatMap((a) => (a.kind === 'create-label' ? [a.name] : [])))
  const known = new Set(repoLabels.map((l) => l.toLowerCase()))

  for (const issue of linear) {
    if (issue.project === SKIPPED_PROJECT) continue
    const copy = issue.githubNumber === null ? undefined : copies.get(issue.githubNumber)
    if (!isOpen(issue)) {
      // A Canceled issue whose copy is still open goes to Not planned.
      if (copy && issue.statusType === 'canceled' && copy.status !== 'Not planned') {
        issueActions.push({ kind: 'set-status', copy: copy.number, status: 'Not planned' })
      }
      continue
    }
    if (!copy) {
      findings.push({ kind: 'missing-copy', issue: issue.id, title: issue.title })
      continue
    }
    linkable.set(issue.id, copy)
    const differs = (
      field: 'title' | 'labels' | 'parent',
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
      warnings.push({
        kind: 'description-differs',
        issue: issue.id,
        copy: copy.number,
        linear: text(issue.description),
        github: text(copy.body),
      })
    }
    if (labelSet(issue.labels).join('\n') !== labelSet(copy.labels).join('\n')) {
      differs('labels', issue.labels, copy.labels)
    }
    const parent = issue.parentId === null ? null : (numberOf.get(issue.parentId) ?? null)
    if (parent !== copy.parentNumber) differs('parent', parent, copy.parentNumber)

    const status = githubStatus(issue)
    if (status && status !== copy.status) {
      issueActions.push({ kind: 'set-status', copy: copy.number, status })
    }
    const have = new Set(copy.labels.map((l) => l.toLowerCase()))
    for (const label of issue.labels) {
      const lower = label.toLowerCase()
      if (!AGENT_LABELS.includes(lower) || have.has(lower)) continue
      have.add(lower)
      // A label the repo lacks and nothing creates would fail on GitHub, so create it first.
      if (!known.has(lower) && !created.has(lower)) {
        created.add(lower)
        labelActions.push({ kind: 'create-label', name: lower })
      }
      issueActions.push({ kind: 'add-label', copy: copy.number, label: lower })
    }
  }
  return {
    findings,
    warnings,
    actions: [...labelActions, ...issueActions, ...planLinks(linear, linkable)],
  }
}

function planRepoLabels(repoLabels: string[]): Action[] {
  const actions: Action[] = []
  const lower = new Set(repoLabels.map((l) => l.toLowerCase()))
  for (const name of LABELS_TO_CREATE) {
    if (!lower.has(name)) actions.push({ kind: 'create-label', name })
  }
  if (repoLabels.includes('bug') && !repoLabels.includes('Bug')) {
    actions.push({ kind: 'rename-label', from: 'bug', to: 'Bug' })
  }
  for (const name of DEFAULT_LABELS) {
    if (repoLabels.includes(name)) actions.push({ kind: 'delete-label', name })
  }
  return actions
}

function planLinks(linear: LinearIssue[], linkable: Map<string, GithubIssue>): Action[] {
  const actions: Action[] = []
  const seenRelated = new Set<string>()
  for (const issue of linear) {
    const copy = linkable.get(issue.id)
    if (!copy) continue
    for (const id of issue.blockedBy) {
      const blocker = linkable.get(id)
      if (blocker && !copy.blockedBy.includes(blocker.number)) {
        actions.push({ kind: 'add-blocked-by', copy: copy.number, blockedBy: blocker.number })
      }
    }
    for (const id of issue.related) {
      const other = linkable.get(id)
      if (!other) continue
      const key = [copy.number, other.number].sort((a, b) => a - b).join('-')
      if (seenRelated.has(key)) continue
      seenRelated.add(key)
      if (!copy.relatesTo.includes(other.number) && !other.relatesTo.includes(copy.number)) {
        actions.push({ kind: 'add-relates-to', copy: copy.number, relatesTo: other.number })
      }
    }
  }
  return actions
}

export function describeAction(a: Action): string {
  switch (a.kind) {
    case 'create-label':
      return `create the label ${a.name}`
    case 'rename-label':
      return `rename the label ${a.from} to ${a.to}`
    case 'delete-label':
      return `delete the label ${a.name}`
    case 'add-label':
      return `#${a.copy}: add the label ${a.label}`
    case 'set-status':
      return `#${a.copy}: set the status ${a.status}`
    case 'add-blocked-by':
      return `#${a.copy}: blocked by #${a.blockedBy}`
    case 'add-relates-to':
      return `#${a.copy}: relates to #${a.relatesTo}`
  }
}

export function formatPlan(plan: Plan): string {
  const parts: string[] = []
  if (plan.findings.length === 0) {
    parts.push('Check passed: every open MyVGC issue has a matching copy on GitHub.')
  } else {
    const lines = plan.findings.map((f) =>
      f.kind === 'missing-copy'
        ? `${f.issue} "${f.title}": no GitHub copy`
        : `${f.issue} (#${f.copy}): ${f.field} differs\n    Linear: ${JSON.stringify(f.linear)}\n    GitHub: ${JSON.stringify(f.github)}`,
    )
    parts.push(`${plan.findings.length} finding(s):\n${lines.join('\n')}`)
  }
  if (plan.warnings.length > 0) {
    const lines = plan.warnings.map(
      (w) =>
        `${w.issue} (#${w.copy}): description differs\n    Linear: ${JSON.stringify(w.linear)}\n    GitHub: ${JSON.stringify(w.github)}`,
    )
    parts.push(
      `${plan.warnings.length} warning(s), which don't block --apply:\n${lines.join('\n')}`,
    )
  }
  parts.push(
    plan.actions.length === 0
      ? 'No changes to make.'
      : `${plan.actions.length} change(s) to make:\n${plan.actions.map((a) => `  ${describeAction(a)}`).join('\n')}`,
  )
  return parts.join('\n')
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

// --- Command line (not covered by tests, which never reach GitHub) ---

const REPO = { owner: 'jobanmendpara', name: 'myvgc' }
const gh = (args: string[]) =>
  execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
const repoFlag = ['-R', `${REPO.owner}/${REPO.name}`]

/** The real client: every action is one `gh` call. Only ever built by `--apply`. */
function ghClient(): GithubClient {
  const nodeIds = new Map<number, string>()
  const nodeId = (n: number) => {
    let id = nodeIds.get(n)
    if (!id) {
      id = gh(['api', `repos/${REPO.owner}/${REPO.name}/issues/${n}`, '--jq', '.node_id']).trim()
      nodeIds.set(n, id)
    }
    return id
  }
  let statusIds: Map<string, string> | undefined
  const statusId = (name: string) => {
    if (!statusIds) {
      const out = gh([
        'api',
        'graphql',
        '-f',
        `query={ repository(owner: "${REPO.owner}", name: "${REPO.name}") { planningStatuses(first: 20) { nodes { id name } } } }`,
      ])
      const nodes = JSON.parse(out).data.repository.planningStatuses.nodes as {
        id: string
        name: string
      }[]
      statusIds = new Map(nodes.map((n) => [n.name, n.id]))
    }
    const id = statusIds.get(name)
    if (!id) throw new Error(`GitHub has no issue status named "${name}"`)
    return id
  }
  const mutate = (query: string, vars: Record<string, string>) =>
    gh([
      'api',
      'graphql',
      '-f',
      `query=${query}`,
      ...Object.entries(vars).flatMap(([k, v]) => ['-f', `${k}=${v}`]),
    ])

  return {
    async run(action) {
      switch (action.kind) {
        case 'create-label':
          gh(['label', 'create', action.name, ...repoFlag])
          break
        case 'rename-label':
          gh(['label', 'edit', action.from, '--name', action.to, ...repoFlag])
          break
        case 'delete-label':
          gh(['label', 'delete', action.name, '--yes', ...repoFlag])
          break
        case 'add-label':
          gh(['issue', 'edit', String(action.copy), '--add-label', action.label, ...repoFlag])
          break
        case 'set-status':
          mutate(
            'mutation($issue: ID!, $status: ID!) { setIssueStatus(input: {issueId: $issue, statusId: $status}) { clientMutationId } }',
            { issue: nodeId(action.copy), status: statusId(action.status) },
          )
          break
        case 'add-blocked-by':
          gh([
            'issue',
            'edit',
            String(action.copy),
            '--add-blocked-by',
            String(action.blockedBy),
            ...repoFlag,
          ])
          break
        case 'add-relates-to':
          mutate(
            'mutation($issue: ID!, $other: ID!) { addRelatesTo(input: {issueId: $issue, relatedIssueId: $other}) { clientMutationId } }',
            { issue: nodeId(action.copy), other: nodeId(action.relatesTo) },
          )
          break
      }
    },
  }
}

const GITHUB_QUERY = `query($endCursor: String) {
  repository(owner: "jobanmendpara", name: "myvgc") {
    issues(states: OPEN, first: 100, after: $endCursor) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title body labels(first: 50) { nodes { name } } parent { number }
        status { name }
        blockedBy(first: 50) { nodes { number } }
        relatesTo(first: 50) { nodes { number } }
      }
    }
  }
}`

interface GraphqlIssue {
  number: number
  title: string
  body: string
  labels: { nodes: { name: string }[] }
  parent: { number: number } | null
  status: { name: string } | null
  blockedBy: { nodes: { number: number }[] }
  relatesTo: { nodes: { number: number }[] }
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
      status: n.status?.name ?? null,
      blockedBy: n.blockedBy.nodes.map((i) => i.number),
      relatesTo: n.relatesTo.nodes.map((i) => i.number),
    })),
  )
}

function readRepoLabels(): string[] {
  const out = gh(['label', 'list', '--limit', '500', '--json', 'name', ...repoFlag])
  return (JSON.parse(out) as { name: string }[]).map((l) => l.name)
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const file = args[args.indexOf('--linear') + 1]
  const checkOnly = args.includes('--check-only')
  const apply = args.includes('--apply')
  if (checkOnly === apply || !args.includes('--linear') || !file) {
    console.error(
      'Usage: node scripts/move-to-github.ts (--check-only | --apply) --linear <linear-snapshot.json>',
    )
    process.exit(2)
  }
  const linearIssues = JSON.parse(readFileSync(file, 'utf8')) as LinearIssue[]
  const plan = planMove(linearIssues, readGithubIssues(), readRepoLabels())
  console.log(formatPlan(plan))
  if (plan.findings.length) process.exit(1)
  if (apply) {
    const done = await applyPlan(plan, ghClient(), { checkOnly: false })
    console.log(`Applied ${done} change(s). Run --check-only again: it should plan none.`)
  }
}
