// Tests scripts/check-pr.ts, the PR rules CI checks in place of CLAUDE.md's prose.
import { describe, expect, it } from 'vitest'
import { type PullRequest, checkPr } from './check-pr.ts'

const pr = (over: Partial<PullRequest> = {}): PullRequest => ({
  title: 'Filter the Users list to Admins',
  branch: 'jobanmendpara/dev-461-filter-the-admin-pages-users-list-to',
  body: 'Closes DEV-461',
  commitMessages: ['Filter the Users list to Admins'],
  files: ['apps/api/src/routes/admin.ts'],
  ...over,
})

describe('checkPr', () => {
  it('passes a PR that names its issue and closes only it', () => {
    expect(checkPr(pr())).toEqual([])
    expect(checkPr(pr({ branch: 'claude/x', title: 'Filter Admins (DEV-461)' }))).toEqual([])
    expect(checkPr(pr({ body: 'Part of DEV-461.\n\nRelated to DEV-449.' }))).toEqual([])
  })

  it('wants the issue in the branch or the title', () => {
    expect(checkPr(pr({ branch: 'claude/upbeat-tesla', body: '' }))).toEqual([
      expect.stringContaining('Name the Linear issue'),
    ])
  })

  it.each([
    'Fixes DEV-449',
    'This closes: DEV-449',
    "This doesn't fix DEV-449",
    'resolves the issue DEV-449',
  ])('refuses a closing word before another issue: %s', (line) => {
    expect(checkPr(pr({ body: `Closes DEV-461\n\n${line}` }))).toEqual([
      expect.stringContaining('DEV-449, which this PR doesn'),
    ])
  })

  it('checks commit messages too', () => {
    const problems = checkPr(pr({ commitMessages: ['Add the filter\n\nFixes DEV-12'] }))
    expect(problems).toEqual([expect.stringContaining('commit "Add the filter"')])
  })

  it('wants the body to say whether the PR closes its issue', () => {
    expect(checkPr(pr({ body: 'Adds a filter.' }))).toEqual([
      expect.stringContaining('Write "Closes DEV-461"'),
    ])
  })

  it('lets data bumps and image bumps through without an issue', () => {
    expect(checkPr(pr({ branch: 'data-bump/showdown', title: 'Data bump', body: '' }))).toEqual([])
  })

  it('wants two accuracy summaries when the image reader changes', () => {
    const files = ['apps/api/src/team-reader.ts']
    expect(checkPr(pr({ files }))).toEqual([expect.stringContaining('pnpm accuracy')])
    const summary = (n: number) =>
      `Reading accuracy, claude-haiku-5-5: ${n} of 12 passed, $0.40 in all`
    expect(
      checkPr(pr({ files, body: `Closes DEV-461\n\n${summary(11)}\n\n${summary(12)}` })),
    ).toEqual([])
  })
})
