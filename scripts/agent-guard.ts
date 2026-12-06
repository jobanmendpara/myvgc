// A Claude Code PreToolUse hook on Bash (.claude/settings.json): refuses the shipping and tracking
// commands CLAUDE.md used to forbid in prose. Reads the hook's JSON on stdin; exit 2 refuses the
// command and shows the reason to the agent.

export interface Refusal {
  pattern: RegExp
  reason: string
}

export const REFUSALS: Refusal[] = [
  {
    pattern: /\bgh\s+pr\s+merge\b(?![^;&|]*--auto)/,
    reason:
      'Queue the merge instead: `gh pr merge <n> --auto --merge --delete-branch`, then wait with `scripts/wait-for-checks.sh <n>`.',
  },
  {
    pattern: /\bgh\s+pr\s+merge\b[^;&|]*--admin\b/,
    reason: "Never merge with --admin: main's required checks apply to admins too (ADR 37).",
  },
  {
    pattern: /\bgh\s+api\b[^;&|]*branches\/main\/protection/,
    reason: "Don't change main's branch protection; only the maintainer does (ADR 37).",
  },
  {
    pattern:
      /\bgh\s+issue\s+(?:create|edit|close|reopen)\b|\bgh\s+api\b[^;&|]*\/issues\b[^;&|]*-X\s*(?:POST|PATCH)/,
    reason:
      'Issues live in Linear (team DEV, project MyVGC); GitHub Issues are mirrors. Create and edit them in Linear.',
  },
  {
    pattern: /\bgit\s+push\b[^;&|]*\s(?:\S+\s+)?(?:HEAD:)?(?:refs\/heads\/)?main\b(?!-)/,
    reason: 'Never push to main: push your branch and open a PR.',
  },
]

/** Why a command is refused, or nothing if it may run. */
export function refusalFor(command: string): string | undefined {
  return REFUSALS.find(({ pattern }) => pattern.test(command))?.reason
}

if (import.meta.main) {
  let input = ''
  for await (const chunk of process.stdin) input += chunk
  const command = JSON.parse(input)?.tool_input?.command
  const reason = typeof command === 'string' ? refusalFor(command) : undefined
  if (reason) {
    console.error(reason)
    process.exit(2)
  }
}
