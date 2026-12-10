// Tests the Linear exporter (scripts/export-linear-snapshot.ts) through its public interface: a fake
// `fetch` stands in for Linear's GraphQL API. Run with `pnpm test:scripts`.
import { describe, expect, test } from 'vitest'
import { exportLinearSnapshot, toLinearIssues, type FetchLike } from './export-linear-snapshot.ts'

const node = (over: Record<string, unknown> & { identifier: string }) => ({
  title: `Title of ${over.identifier}`,
  description: `Body of ${over.identifier}`,
  labels: { nodes: [{ name: 'Feature' }] },
  parent: null,
  project: { name: 'MyVGC' },
  state: { name: 'Backlog', type: 'backlog' },
  relations: { nodes: [] },
  inverseRelations: { nodes: [] },
  attachments: { nodes: [] },
  ...over,
})

describe('toLinearIssues', () => {
  test('maps the fields the move script reads', () => {
    const [issue] = toLinearIssues([
      node({
        identifier: 'DEV-5',
        description: null,
        labels: { nodes: [{ name: 'Bug' }, { name: 'ready-for-agent' }] },
        state: { name: 'In Review', type: 'started' },
      }),
    ])
    expect(issue).toEqual({
      id: 'DEV-5',
      title: 'Title of DEV-5',
      description: null,
      labels: ['Bug', 'ready-for-agent'],
      parentId: null,
      project: 'MyVGC',
      status: 'In Review',
      statusType: 'started',
      blockedBy: [],
      related: [],
      githubNumber: null,
    })
  })

  test("the parent is the parent's identifier", () => {
    const [issue] = toLinearIssues([
      node({ identifier: 'DEV-5', parent: { identifier: 'DEV-332' } }),
    ])
    expect(issue!.parentId).toBe('DEV-332')
  })

  test('an issue that another one blocks lists that blocker, whichever side Linear reports', () => {
    const issues = toLinearIssues([
      node({
        identifier: 'DEV-2',
        inverseRelations: { nodes: [{ type: 'blocks', issue: { identifier: 'DEV-1' } }] },
      }),
      // DEV-1 holds the "blocks" relation on its own side; it is not blocked by DEV-2.
      node({
        identifier: 'DEV-1',
        relations: { nodes: [{ type: 'blocks', relatedIssue: { identifier: 'DEV-2' } }] },
      }),
    ])
    expect(issues.find((i) => i.id === 'DEV-2')!.blockedBy).toEqual(['DEV-1'])
    expect(issues.find((i) => i.id === 'DEV-1')!.blockedBy).toEqual([])
  })

  test('related issues come from both sides, once each, and duplicates are not related', () => {
    const [issue] = toLinearIssues([
      node({
        identifier: 'DEV-1',
        relations: {
          nodes: [
            { type: 'related', relatedIssue: { identifier: 'DEV-2' } },
            { type: 'duplicate', relatedIssue: { identifier: 'DEV-9' } },
          ],
        },
        inverseRelations: {
          nodes: [
            { type: 'related', issue: { identifier: 'DEV-3' } },
            { type: 'related', issue: { identifier: 'DEV-2' } },
          ],
        },
      }),
    ])
    expect(issue!.related).toEqual(['DEV-2', 'DEV-3'])
  })

  test('githubNumber comes from the /issues/N attachment and ignores /pull/N', () => {
    const [issue] = toLinearIssues([
      node({
        identifier: 'DEV-1',
        attachments: {
          nodes: [
            { url: 'https://github.com/jobanmendpara/myvgc/pull/789' },
            { url: 'https://github.com/jobanmendpara/myvgc/commit/8f772c4' },
            { url: 'https://github.com/jobanmendpara/myvgc/issues/534' },
          ],
        },
      }),
    ])
    expect(issue!.githubNumber).toBe(534)
  })

  test('an issue with only a pull request attachment has no githubNumber', () => {
    const [issue] = toLinearIssues([
      node({
        identifier: 'DEV-1',
        attachments: { nodes: [{ url: 'https://github.com/jobanmendpara/myvgc/pull/789' }] },
      }),
    ])
    expect(issue!.githubNumber).toBeNull()
  })

  test('Puffin issues are left out', () => {
    const issues = toLinearIssues([
      node({ identifier: 'DEV-1' }),
      node({ identifier: 'DEV-2', project: { name: 'Puffin' } }),
    ])
    expect(issues.map((i) => i.id)).toEqual(['DEV-1'])
  })

  test('Duplicate issues are left out', () => {
    const issues = toLinearIssues([
      node({ identifier: 'DEV-1' }),
      node({ identifier: 'DEV-2', state: { name: 'Duplicate', type: 'duplicate' } }),
    ])
    expect(issues.map((i) => i.id)).toEqual(['DEV-1'])
  })

  test('an issue with no project gets an empty project name', () => {
    const [issue] = toLinearIssues([node({ identifier: 'DEV-1', project: null })])
    expect(issue!.project).toBe('')
  })
})

interface Body {
  query: string
  variables: { after: string | null; filter: unknown }
}

describe('exportLinearSnapshot', () => {
  const page = (nodes: unknown[], endCursor: string | null) => ({
    data: { issues: { pageInfo: { hasNextPage: endCursor !== null, endCursor }, nodes } },
  })
  const fakeFetch = (responses: unknown[]) => {
    const requests: { url: string; headers: Record<string, string>; body: Body }[] = []
    const fetchFn: FetchLike = async (url, init) => {
      requests.push({ url, headers: init.headers, body: JSON.parse(init.body) })
      return { ok: true, status: 200, json: async () => responses[requests.length - 1] }
    }
    return { fetchFn, requests }
  }

  test('pages through every page and returns all the issues', async () => {
    const { fetchFn, requests } = fakeFetch([
      page([node({ identifier: 'DEV-1' }), node({ identifier: 'DEV-2' })], 'c1'),
      page([node({ identifier: 'DEV-3', parent: { identifier: 'DEV-1' } })], null),
    ])
    const issues = await exportLinearSnapshot({ apiKey: 'lin_key', fetchFn })
    expect(issues.map((i) => [i.id, i.parentId])).toEqual([
      ['DEV-1', null],
      ['DEV-2', null],
      ['DEV-3', 'DEV-1'],
    ])
    expect(requests.map((r) => r.body.variables.after)).toEqual([null, 'c1'])
  })

  test('asks Linear for open DEV issues of the MyVGC project, signed with the key', async () => {
    const { fetchFn, requests } = fakeFetch([page([], null)])
    await exportLinearSnapshot({ apiKey: 'lin_key', fetchFn })
    const [req] = requests
    expect(req!.url).toBe('https://api.linear.app/graphql')
    expect(req!.headers.Authorization).toBe('lin_key')
    expect(req!.body.variables.filter).toEqual({
      team: { key: { eq: 'DEV' } },
      project: { name: { eq: 'MyVGC' } },
      state: { type: { nin: ['completed', 'canceled', 'duplicate'] } },
    })
    // The query asks for the parent's identifier, the fix for the dry run's null parents.
    expect(req!.body.query).toMatch(/parent\s*{\s*identifier/)
  })

  test('is read-only: every request is a query and none is a mutation', async () => {
    const { fetchFn, requests } = fakeFetch([
      page([node({ identifier: 'DEV-1' })], 'c1'),
      page([node({ identifier: 'DEV-2' })], null),
    ])
    await exportLinearSnapshot({ apiKey: 'lin_key', fetchFn })
    expect(requests.length).toBeGreaterThan(0)
    for (const { body } of requests) {
      expect(body.query.trim()).toMatch(/^query\b/)
      expect(body.query).not.toMatch(/\bmutation\b|\bsubscription\b/i)
    }
  })

  test('an HTTP error stops the export', async () => {
    const fetchFn: FetchLike = async () => ({ ok: false, status: 401, json: async () => ({}) })
    await expect(exportLinearSnapshot({ apiKey: 'bad', fetchFn })).rejects.toThrow(/401/)
  })

  test('a GraphQL error stops the export', async () => {
    const { fetchFn } = fakeFetch([{ errors: [{ message: 'Bad filter' }] }])
    await expect(exportLinearSnapshot({ apiKey: 'k', fetchFn })).rejects.toThrow(/Bad filter/)
  })
})
