// Tests scripts/agent-guard.ts, the hook that refuses shipping commands CLAUDE.md used to forbid.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { refusalFor } from './agent-guard.ts'

describe('refusalFor', () => {
  it.each([
    'gh pr merge 12 --auto --merge --delete-branch',
    'gh pr create --title "x" --body "Closes DEV-1" && gh pr merge 12 --auto --merge --delete-branch',
    'git push -u origin claude/dev-461-filter',
    'git push origin main-fix',
    'gh api repos/o/r/pulls/12/files',
    'scripts/wait-for-checks.sh 12',
  ])('lets through %s', (command) => {
    expect(refusalFor(command)).toBeUndefined()
  })

  it.each([
    ['gh pr merge 12 --merge', 'Queue the merge'],
    ['gh pr merge 12 --auto --admin', '--admin'],
    ['gh api -X DELETE repos/o/r/branches/main/protection/enforce_admins', 'branch protection'],
    ['gh issue create --title Bug', 'Linear'],
    ['gh api repos/o/r/issues -X POST -f title=Bug', 'Linear'],
    ['git push origin main', 'Never push to main'],
    ['git push origin HEAD:main', 'Never push to main'],
  ])('refuses %s', (command, reason) => {
    expect(refusalFor(command)).toContain(reason)
  })
})

describe('the hook', () => {
  const run = (command: string) => {
    try {
      execFileSync('node', [join(import.meta.dirname, 'agent-guard.ts')], {
        input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
        stdio: ['pipe', 'pipe', 'pipe'],
      })
      return 0
    } catch (error) {
      return (error as { status: number }).status
    }
  }

  it('exits 2 to refuse and 0 to allow', () => {
    expect(run('gh pr merge 1 --admin')).toBe(2)
    expect(run('pnpm test')).toBe(0)
  })
})
