// Tests the move script (scripts/move-to-github.ts) through its public interface: snapshots in, a
// plan out, and the apply step against a fake GitHub client. Run with `pnpm test:scripts`.
import { describe, expect, test } from 'vitest'
import {
  applyPlan,
  formatPlan,
  planMove,
  type GithubClient,
  type GithubIssue,
  type LinearIssue,
} from './move-to-github.ts'

const linear = (over: Partial<LinearIssue> & { id: string }): LinearIssue => ({
  title: `Title of ${over.id}`,
  description: `Body of ${over.id}`,
  labels: ['Feature'],
  parentId: null,
  project: 'MyVGC',
  statusType: 'backlog',
  githubNumber: null,
  ...over,
})

const github = (over: Partial<GithubIssue> & { number: number }): GithubIssue => ({
  title: `Title of #${over.number}`,
  body: `Body of #${over.number}`,
  labels: ['Feature'],
  parentNumber: null,
  ...over,
})

// A Linear issue and the copy that matches it exactly.
const pair = (n: number, over: Partial<LinearIssue> = {}) => ({
  l: linear({
    id: `DEV-${n}`,
    title: `T${n}`,
    description: `D${n}`,
    githubNumber: 100 + n,
    ...over,
  }),
  g: github({ number: 100 + n, title: `T${n}`, body: `D${n}` }),
})

describe('planMove', () => {
  test('AC-12.1: an open MyVGC issue with no GitHub copy is reported as missing', () => {
    const plan = planMove([linear({ id: 'DEV-1' })], [])
    expect(plan.findings).toEqual([
      { kind: 'missing-copy', issue: 'DEV-1', title: 'Title of DEV-1' },
    ])
  })

  test('a copy that the snapshot of GitHub does not hold counts as missing too', () => {
    const plan = planMove([linear({ id: 'DEV-1', githubNumber: 55 })], [])
    expect(plan.findings.map((f) => f.kind)).toEqual(['missing-copy'])
  })

  test('closed Linear issues are not reported', () => {
    const plan = planMove(
      [
        linear({ id: 'DEV-1', statusType: 'completed' }),
        linear({ id: 'DEV-2', statusType: 'canceled' }),
      ],
      [],
    )
    expect(plan.findings).toEqual([])
  })

  test('AC-12.2: each difference in title, description, labels or parent is reported by field', () => {
    const a = pair(1)
    const parent = pair(2)
    const l = { ...a.l, parentId: 'DEV-2', labels: ['Feature', 'ready-for-agent'] }
    const g = { ...a.g, title: 'Another title', body: 'Another body', parentNumber: 999 }
    const plan = planMove([l, parent.l], [g, parent.g])
    expect(plan.findings).toEqual([
      {
        kind: 'differs',
        issue: 'DEV-1',
        copy: 101,
        field: 'title',
        linear: 'T1',
        github: 'Another title',
      },
      {
        kind: 'differs',
        issue: 'DEV-1',
        copy: 101,
        field: 'description',
        linear: 'D1',
        github: 'Another body',
      },
      {
        kind: 'differs',
        issue: 'DEV-1',
        copy: 101,
        field: 'labels',
        linear: ['Feature', 'ready-for-agent'],
        github: ['Feature'],
      },
      { kind: 'differs', issue: 'DEV-1', copy: 101, field: 'parent', linear: 102, github: 999 },
    ])
  })

  test('a copy that matches in every field gives no finding', () => {
    const a = pair(1)
    const parent = pair(2)
    const child = { ...a.l, parentId: 'DEV-2' }
    const childCopy = { ...a.g, parentNumber: 102 }
    expect(planMove([child, parent.l], [childCopy, parent.g]).findings).toEqual([])
  })

  test('line endings, trailing space and label order or case do not count as differences', () => {
    const a = pair(1, { description: 'one\ntwo\n', labels: ['Bug', 'ready-for-agent'] })
    const g = { ...a.g, body: 'one\r\ntwo', labels: ['ready-for-agent', 'bug'] }
    expect(planMove([a.l], [g]).findings).toEqual([])
  })

  test('a missing description matches an empty body', () => {
    const a = pair(1, { description: null })
    expect(planMove([a.l], [{ ...a.g, body: '' }]).findings).toEqual([])
  })

  test('AC-12.3: no Puffin issue appears in the plan, as missing, differing or as a parent', () => {
    const puffinMissing = linear({ id: 'DEV-90', project: 'Puffin' })
    const puffinDiffers = pair(91, { project: 'Puffin' })
    const puffinParent = pair(92, { project: 'Puffin' })
    const child = pair(93, { parentId: 'DEV-92' })
    const plan = planMove(
      [puffinMissing, puffinDiffers.l, puffinParent.l, child.l],
      [
        { ...puffinDiffers.g, title: 'changed' },
        puffinParent.g,
        { ...child.g, parentNumber: 192, title: 'x' },
      ],
    )
    expect(JSON.stringify(plan)).not.toMatch(/DEV-9[0-2]/)
    expect(plan.findings.map((f) => f.issue)).toEqual(['DEV-93'])
  })

  test('the plan changes nothing: it holds no actions in this ticket', () => {
    expect(planMove([linear({ id: 'DEV-1' })], []).actions).toEqual([])
  })
})

describe('formatPlan', () => {
  test('says all copies match when there are no findings', () => {
    expect(formatPlan({ findings: [], actions: [] })).toMatch(
      /every open MyVGC issue has a matching copy/i,
    )
  })

  test('names each missing issue and each differing field', () => {
    const a = pair(1)
    const plan = planMove([a.l, linear({ id: 'DEV-2' })], [{ ...a.g, title: 'x' }])
    const text = formatPlan(plan)
    expect(text).toMatch(/DEV-2.*no GitHub copy/)
    expect(text).toMatch(/DEV-1.*#101.*title/)
  })
})

describe('applyPlan', () => {
  const fake = () => {
    const calls: string[] = []
    const client: GithubClient = {
      run: async (action) => {
        calls.push(action.kind)
      },
    }
    return { client, calls }
  }

  test('check-only: findings never reach the client', async () => {
    const { client, calls } = fake()
    const plan = planMove([linear({ id: 'DEV-1' })], [])
    const applied = await applyPlan(plan, client, { checkOnly: true })
    expect(calls).toEqual([])
    expect(applied).toBe(0)
  })

  test('without check-only, findings are still only reported and actions go to the client in order', async () => {
    const { client, calls } = fake()
    const plan = {
      findings: planMove([linear({ id: 'DEV-1' })], []).findings,
      actions: [{ kind: 'noop-one' }, { kind: 'noop-two' }],
    }
    const applied = await applyPlan(plan, client, { checkOnly: false })
    expect(calls).toEqual(['noop-one', 'noop-two'])
    expect(applied).toBe(2)
  })

  test("check-only skips even the plan's actions", async () => {
    const { client, calls } = fake()
    await applyPlan({ findings: [], actions: [{ kind: 'noop-one' }] }, client, { checkOnly: true })
    expect(calls).toEqual([])
  })
})
