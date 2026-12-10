// Read-only exporter for the move script (DEV-332). Reads the open issues of the MyVGC project from
// Linear's GraphQL API and prints the JSON array of LinearIssue that `move-to-github.ts --linear` takes.
// It only ever sends GraphQL queries, never mutations.
//
//   LINEAR_API_KEY=lin_api_... node scripts/export-linear-snapshot.ts > linear.json
//
// The key is the maintainer's own personal API key, set in their shell: never committed, and no
// Actions secret.
import type { LinearIssue } from './move-to-github.ts'

const ENDPOINT = 'https://api.linear.app/graphql'
const SKIPPED_PROJECT = 'Puffin'

/** The part of `fetch` the exporter uses. Tests pass a fake. */
export type FetchLike = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

export const QUERY = `query Snapshot($filter: IssueFilter, $after: String) {
  issues(filter: $filter, first: 100, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes {
      identifier
      title
      description
      labels(first: 50) { nodes { name } }
      parent { identifier }
      project { name }
      state { name type }
      relations(first: 100) { nodes { type relatedIssue { identifier } } }
      inverseRelations(first: 100) { nodes { type issue { identifier } } }
      attachments(first: 100) { nodes { url } }
    }
  }
}`

const FILTER = {
  team: { key: { eq: 'DEV' } },
  project: { name: { eq: 'MyVGC' } },
  state: { type: { nin: ['completed', 'canceled', 'duplicate'] } },
}

export interface LinearNode {
  identifier: string
  title: string
  description: string | null
  labels: { nodes: { name: string }[] }
  parent: { identifier: string } | null
  project: { name: string } | null
  state: { name: string; type: string }
  relations: { nodes: { type: string; relatedIssue: { identifier: string } }[] }
  inverseRelations: { nodes: { type: string; issue: { identifier: string } }[] }
  attachments: { nodes: { url: string }[] }
}

const GITHUB_ISSUE_URL = /^https:\/\/github\.com\/[^/]+\/[^/]+\/issues\/(\d+)(?:[/?#]|$)/

/** Pure: Linear's GraphQL nodes in, the move script's snapshot out. Puffin and Duplicate issues are left out. */
export function toLinearIssues(nodes: LinearNode[]): LinearIssue[] {
  return nodes
    .filter((n) => n.project?.name !== SKIPPED_PROJECT && n.state.type !== 'duplicate')
    .map((n) => {
      const copy = n.attachments.nodes
        .map((a) => GITHUB_ISSUE_URL.exec(a.url))
        .find((m) => m !== null)
      return {
        id: n.identifier,
        title: n.title,
        description: n.description,
        labels: n.labels.nodes.map((l) => l.name),
        parentId: n.parent?.identifier ?? null,
        project: n.project?.name ?? '',
        status: n.state.name,
        statusType: n.state.type,
        // "A blocks B" is stored on A as a relation and on B as an inverse relation.
        blockedBy: n.inverseRelations.nodes
          .filter((r) => r.type === 'blocks')
          .map((r) => r.issue.identifier),
        related: [
          ...new Set([
            ...n.relations.nodes
              .filter((r) => r.type === 'related')
              .map((r) => r.relatedIssue.identifier),
            ...n.inverseRelations.nodes
              .filter((r) => r.type === 'related')
              .map((r) => r.issue.identifier),
          ]),
        ],
        githubNumber: copy ? Number(copy[1]) : null,
      }
    })
}

interface Page {
  data?: {
    issues: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: LinearNode[] }
  }
  errors?: { message: string }[]
}

/** Reads every open MyVGC issue, page by page. */
export async function exportLinearSnapshot(options: {
  apiKey: string
  fetchFn: FetchLike
}): Promise<LinearIssue[]> {
  const nodes: LinearNode[] = []
  let after: string | null = null
  for (;;) {
    const res = await options.fetchFn(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: options.apiKey },
      body: JSON.stringify({ query: QUERY, variables: { filter: FILTER, after } }),
    })
    if (!res.ok) throw new Error(`Linear answered HTTP ${res.status}`)
    const body = (await res.json()) as Page
    if (body.errors?.length)
      throw new Error(`Linear: ${body.errors.map((e) => e.message).join('; ')}`)
    if (!body.data) throw new Error('Linear sent no data')
    const { pageInfo, nodes: page } = body.data.issues
    nodes.push(...page)
    if (!pageInfo.hasNextPage || !pageInfo.endCursor) break
    after = pageInfo.endCursor
  }
  return toLinearIssues(nodes)
}

if (import.meta.main) {
  const apiKey = process.env.LINEAR_API_KEY
  if (!apiKey) {
    console.error('Set LINEAR_API_KEY to your Linear personal API key.')
    process.exit(2)
  }
  const issues = await exportLinearSnapshot({ apiKey, fetchFn: fetch as FetchLike })
  console.log(JSON.stringify(issues, null, 2))
  console.error(`Exported ${issues.length} open issue(s).`)
}
