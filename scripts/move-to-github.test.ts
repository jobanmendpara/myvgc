// Tests the move script (scripts/move-to-github.ts) through its public interface: snapshots in, a
// plan out, and the apply step against a fake GitHub client. Run with `pnpm test:scripts`.
import { describe, expect, test } from 'vitest'
import {
  applyPlan,
  formatPlan,
  planMove as planMoveWithLabels,
  type GithubClient,
  type GithubIssue,
  type LinearIssue,
  type Plan,
} from './move-to-github.ts'

// The repo's labels when nothing needs creating, renaming or deleting.
const SETTLED_LABELS = ['Bug', 'Feature', 'needs-info', 'needs-triage', 'ready-for-agent']
const planMove = (l: LinearIssue[], g: GithubIssue[], labels: string[] = SETTLED_LABELS) =>
  planMoveWithLabels(l, g, labels)

const linear = (over: Partial<LinearIssue> & { id: string }): LinearIssue => ({
  title: `Title of ${over.id}`,
  description: `Body of ${over.id}`,
  labels: ['Feature'],
  parentId: null,
  project: 'MyVGC',
  status: 'Backlog',
  statusType: 'backlog',
  blockedBy: [],
  related: [],
  githubNumber: null,
  ...over,
})

const github = (over: Partial<GithubIssue> & { number: number }): GithubIssue => ({
  title: `Title of #${over.number}`,
  body: `Body of #${over.number}`,
  labels: ['Feature'],
  parentNumber: null,
  status: 'Backlog',
  blockedBy: [],
  relatesTo: [],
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

  test('AC-12.2: each difference in title, labels or parent is reported by field', () => {
    const a = pair(1)
    const parent = pair(2)
    const l = { ...a.l, parentId: 'DEV-2', labels: ['Feature', 'ready-for-agent'] }
    const g = { ...a.g, title: 'Another title', parentNumber: 999 }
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
        field: 'labels',
        linear: ['Feature', 'ready-for-agent'],
        github: ['Feature'],
      },
      { kind: 'differs', issue: 'DEV-1', copy: 101, field: 'parent', linear: 102, github: 999 },
    ])
  })

  test('AC-12.2: a description difference is a warning, not a finding', () => {
    const a = pair(1)
    const plan = planMove([a.l], [{ ...a.g, body: 'Another body' }])
    expect(plan.findings).toEqual([])
    expect(plan.warnings).toEqual([
      {
        kind: 'description-differs',
        issue: 'DEV-1',
        copy: 101,
        linear: 'D1',
        github: 'Another body',
      },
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

  test('a missing copy plans no action', () => {
    expect(planMove([linear({ id: 'DEV-1' })], []).actions).toEqual([])
  })

  test('a settled copy plans no action', () => {
    const a = pair(1)
    expect(planMove([a.l], [a.g]).actions).toEqual([])
  })
})

describe('planMove: statuses (AC-13.1)', () => {
  const cases: [string, string, string, string][] = [
    ['Backlog', 'backlog', 'Todo', 'Backlog'],
    ['Todo', 'unstarted', 'Backlog', 'Todo'],
    ['In Progress', 'started', 'Backlog', 'In progress'],
    ['In Review', 'started', 'Backlog', 'In review'],
    ['Canceled', 'canceled', 'Backlog', 'Not planned'],
  ]
  test.each(cases)('Linear %s (%s) gives the copy %s -> %s', (status, statusType, from, to) => {
    const a = pair(1, { status, statusType })
    const plan = planMove([a.l], [{ ...a.g, status: from }])
    expect(plan.actions).toEqual([{ kind: 'set-status', copy: 101, status: to }])
  })

  test('a copy that already has the status plans nothing', () => {
    const a = pair(1, { status: 'In Review', statusType: 'started' })
    expect(planMove([a.l], [{ ...a.g, status: 'In review' }]).actions).toEqual([])
  })

  test('a copy with no status yet gets one', () => {
    const a = pair(1, { status: 'Todo', statusType: 'unstarted' })
    expect(planMove([a.l], [{ ...a.g, status: null }]).actions).toEqual([
      { kind: 'set-status', copy: 101, status: 'Todo' },
    ])
  })

  test('a completed Linear issue is left alone', () => {
    const a = pair(1, { status: 'Done', statusType: 'completed' })
    expect(planMove([a.l], [{ ...a.g, status: 'Todo' }]).actions).toEqual([])
  })

  test('a Canceled issue without an open copy plans nothing and is not reported', () => {
    const plan = planMove([linear({ id: 'DEV-1', status: 'Canceled', statusType: 'canceled' })], [])
    expect(plan).toEqual({ findings: [], warnings: [], actions: [] })
  })

  test('a Duplicate issue is not open: no finding without a copy, and no action with one', () => {
    const none = planMove(
      [linear({ id: 'DEV-1', status: 'Duplicate', statusType: 'duplicate' })],
      [],
    )
    expect(none).toEqual({ findings: [], warnings: [], actions: [] })
    const a = pair(1, { status: 'Duplicate', statusType: 'duplicate' })
    const withCopy = planMove([a.l], [{ ...a.g, title: 'Other', status: 'Backlog' }])
    expect(withCopy).toEqual({ findings: [], warnings: [], actions: [] })
  })

  test('a Puffin issue gets no status', () => {
    const a = pair(1, { project: 'Puffin', status: 'Todo', statusType: 'unstarted' })
    expect(planMove([a.l], [a.g]).actions).toEqual([])
  })
})

describe('planMove: Agent labels (AC-13.2)', () => {
  test('creates needs-info and needs-triage when the repo lacks them', () => {
    const plan = planMove([], [], ['Feature', 'ready-for-agent'])
    expect(plan.actions).toEqual([
      { kind: 'create-label', name: 'needs-info' },
      { kind: 'create-label', name: 'needs-triage' },
    ])
  })

  test('creates a label once, before it is added to the copy', () => {
    const a = pair(1, { labels: ['Feature', 'needs-info'] })
    const b = pair(2, { labels: ['Feature', 'needs-info'] })
    const plan = planMove([a.l, b.l], [a.g, b.g], ['Feature', 'needs-triage', 'ready-for-agent'])
    expect(plan.actions).toEqual([
      { kind: 'create-label', name: 'needs-info' },
      { kind: 'add-label', copy: 101, label: 'needs-info' },
      { kind: 'add-label', copy: 102, label: 'needs-info' },
    ])
  })

  test('adds each Agent label the copy lacks, and no other label', () => {
    const a = pair(1, { labels: ['Feature', 'ready-for-agent', 'needs-triage', 'Odd'] })
    const g = { ...a.g, labels: ['Feature', 'needs-triage'] }
    expect(planMove([a.l], [g]).actions).toEqual([
      { kind: 'add-label', copy: 101, label: 'ready-for-agent' },
    ])
  })

  test('label names compare without case', () => {
    const a = pair(1, { labels: ['Feature', 'Ready-For-Agent'] })
    const g = { ...a.g, labels: ['Feature', 'ready-for-agent'] }
    expect(planMove([a.l], [g], ['feature', 'NEEDS-INFO', 'needs-triage']).actions).toEqual([])
  })
})

describe('planMove: tidying labels (AC-14.1)', () => {
  const NINE = [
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

  test('deletes the nine default labels and renames bug to Bug', () => {
    const plan = planMove([], [], [...NINE, 'bug', 'Feature', 'needs-info', 'needs-triage'])
    expect(plan.actions).toEqual([
      { kind: 'rename-label', from: 'bug', to: 'Bug' },
      ...NINE.map((name) => ({ kind: 'delete-label', name })),
    ])
  })

  test('leaves alone a repo that is already tidy', () => {
    expect(planMove([], [], SETTLED_LABELS).actions).toEqual([])
  })

  test('does not rename bug when Bug exists', () => {
    expect(planMove([], [], [...SETTLED_LABELS, 'bug']).actions).toEqual([])
  })
})

describe('planMove: links (AC-13.3)', () => {
  test('a blocker becomes a blocked-by link between the copies', () => {
    const a = pair(1)
    const b = pair(2, { blockedBy: ['DEV-1'] })
    expect(planMove([a.l, b.l], [a.g, b.g]).actions).toEqual([
      { kind: 'add-blocked-by', copy: 102, blockedBy: 101 },
    ])
  })

  test('a related pair becomes one Relates to link, even when Linear lists it both ways', () => {
    const a = pair(1, { related: ['DEV-2'] })
    const b = pair(2, { related: ['DEV-1'] })
    expect(planMove([a.l, b.l], [a.g, b.g]).actions).toEqual([
      { kind: 'add-relates-to', copy: 101, relatesTo: 102 },
    ])
  })

  test('links that GitHub already has plan nothing, whichever copy holds them', () => {
    const a = pair(1, { related: ['DEV-2'] })
    const b = pair(2, { blockedBy: ['DEV-1'] })
    const plan = planMove([a.l, b.l], [{ ...a.g }, { ...b.g, blockedBy: [101], relatesTo: [101] }])
    expect(plan.actions).toEqual([])
  })

  test('a link to an issue that is closed, Puffin or without a copy is skipped', () => {
    const open = pair(1, { blockedBy: ['DEV-2', 'DEV-3', 'DEV-4', 'DEV-5'], related: ['DEV-2'] })
    const done = pair(2, { statusType: 'completed', status: 'Done' })
    const puffin = pair(3, { project: 'Puffin' })
    const noCopy = linear({ id: 'DEV-4' })
    expect(
      planMove([open.l, done.l, puffin.l, noCopy], [open.g, done.g, puffin.g]).actions,
    ).toEqual([])
  })
})

describe('planMove: running it twice (AC-13.4)', () => {
  test('after the actions are applied to the snapshot, the second plan holds none', async () => {
    const a = pair(1, { status: 'In Review', statusType: 'started', labels: ['Bug', 'needs-info'] })
    const b = pair(2, { blockedBy: ['DEV-1'], related: ['DEV-1'], labels: ['Feature'] })
    const l = [a.l, b.l]
    const gh = [
      { ...a.g, labels: ['bug'], status: 'Todo' },
      { ...b.g, labels: ['Feature'] },
    ]
    let labels = ['bug', 'Feature', 'wontfix']
    const first = planMove(l, gh, labels)
    expect(first.actions.length).toBeGreaterThan(0)

    const client: GithubClient = {
      run: async (action) => {
        const copy = gh.find((g) => 'copy' in action && g.number === action.copy)
        if (action.kind === 'create-label') labels = [...labels, action.name]
        if (action.kind === 'delete-label') labels = labels.filter((n) => n !== action.name)
        if (action.kind === 'rename-label') {
          labels = labels.map((n) => (n === action.from ? action.to : n))
          for (const g of gh) g.labels = g.labels.map((n) => (n === action.from ? action.to : n))
        }
        if (copy && action.kind === 'add-label') copy.labels.push(action.label)
        if (copy && action.kind === 'set-status') copy.status = action.status
        if (copy && action.kind === 'add-blocked-by') copy.blockedBy.push(action.blockedBy)
        if (copy && action.kind === 'add-relates-to') copy.relatesTo.push(action.relatesTo)
      },
    }
    await applyPlan(first, client, { checkOnly: false })
    expect(planMove(l, gh, labels)).toEqual({ findings: [], warnings: [], actions: [] })
  })
})

describe('formatPlan', () => {
  test('lists each action under the findings', () => {
    const text = formatPlan({
      findings: [],
      warnings: [],
      actions: [
        { kind: 'set-status', copy: 7, status: 'Todo' },
        { kind: 'add-blocked-by', copy: 7, blockedBy: 8 },
      ],
    })
    expect(text).toMatch(/2 change\(s\)/)
    expect(text).toMatch(/#7.*Todo/)
    expect(text).toMatch(/#7.*blocked by #8/)
  })

  test('says all copies match when there are no findings', () => {
    expect(formatPlan({ findings: [], warnings: [], actions: [] })).toMatch(
      /every open MyVGC issue has a matching copy/i,
    )
  })

  test('lists warnings apart from findings, and a check with only warnings still passes', () => {
    const a = pair(1)
    const plan = planMove([a.l], [{ ...a.g, body: 'Another body' }])
    const text = formatPlan(plan)
    expect(text).toMatch(/Check passed/)
    expect(text).toMatch(/1 warning\(s\)/)
    expect(text).toMatch(/DEV-1 \(#101\): description differs/)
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
    const plan: Plan = {
      findings: planMove([linear({ id: 'DEV-1' })], []).findings,
      warnings: [],
      actions: [
        { kind: 'create-label', name: 'needs-info' },
        { kind: 'set-status', copy: 1, status: 'Todo' },
      ],
    }
    const applied = await applyPlan(plan, client, { checkOnly: false })
    expect(calls).toEqual(['create-label', 'set-status'])
    expect(applied).toBe(2)
  })

  test("check-only skips even the plan's actions", async () => {
    const { client, calls } = fake()
    await applyPlan(
      { findings: [], warnings: [], actions: [{ kind: 'create-label', name: 'x' }] },
      client,
      {
        checkOnly: true,
      },
    )
    expect(calls).toEqual([])
  })
})
