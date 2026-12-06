// `node scripts/check-pr.ts`: the PR rules that used to be prose in CLAUDE.md, checked in CI on
// every pull request (the `pr-text` job in ci.yml). Reads the PR from $GITHUB_EVENT_PATH and its
// commits and files through `gh api`. Prints each problem and exits 1 if there are any.
//
// Data bumps and image bumps (`data-bump/*`, `image-bump/*`) and Renovate's PRs track no Linear
// issue, so they skip the issue rules.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

export interface PullRequest {
  title: string
  branch: string
  body: string
  commitMessages: string[]
  files: string[]
}

const ISSUE = /\bDEV-(\d+)\b/gi
// Linear's GitHub integration reads any of these right before an identifier as closing it, even
// after "doesn't", and with a colon or "the" between.
const CLOSING =
  /\b(?:close[sd]?|closing|fix(?:e[sd])?|fixing|resolve[sd]?|resolving)\b[\s:]+(?:the\s+)?(?:issue\s+)?DEV-(\d+)\b/gi
const PARTIAL = /\b(?:Part of|Related to)\s+DEV-(\d+)\b/gi

/** Paths whose change can make the image reader read worse (ADR 24). */
export const READER_PATHS = [
  /^apps\/api\/src\/team-reader\.ts$/,
  /^packages\/core\/src\/seen-team\.ts$/,
  /^apps\/api\/src\/config\.ts$/,
  /^apps\/web\/app\/lib\/shrink-image\.ts$/,
]
const ACCURACY_SUMMARY = /Reading accuracy, [^:\n]+: \d+ of \d+ passed/g

const AUTOMATED_BRANCH = /^(?:data-bump|image-bump|renovate)\//

const ids = (text: string, pattern: RegExp) =>
  new Set([...text.matchAll(pattern)].map((m) => Number(m[1])))

/** Everything wrong with a PR, one sentence each. */
export function checkPr(pr: PullRequest): string[] {
  const problems: string[] = []
  const automated = AUTOMATED_BRANCH.test(pr.branch)
  const own = new Set([...ids(pr.branch, ISSUE), ...ids(pr.title, ISSUE)])

  if (!automated && own.size === 0)
    problems.push(
      'Name the Linear issue (such as DEV-31) in the branch name or the PR title, so Linear links the PR.',
    )

  const texts = [
    { where: 'the PR body', text: pr.body },
    ...pr.commitMessages.map((text) => ({
      where: `commit "${text.split('\n')[0]}"`,
      text,
    })),
  ]
  for (const { where, text } of texts)
    for (const id of ids(text, CLOSING))
      if (!own.has(id))
        problems.push(
          `${where} uses a closing word before DEV-${id}, which this PR doesn't track: Linear would ` +
            `close it on merge. Write "Related to DEV-${id}" or "Part of DEV-${id}".`,
        )

  const says = new Set([...ids(pr.body, CLOSING), ...ids(pr.body, PARTIAL)])
  if (!automated && own.size > 0 && ![...own].some((id) => says.has(id)))
    problems.push(
      `Write "Closes DEV-${[...own][0]}" in the PR body if this PR finishes the issue, or "Part of ` +
        `DEV-${[...own][0]}" if it doesn't.`,
    )

  const reader = pr.files.filter((file) => READER_PATHS.some((path) => path.test(file)))
  if (reader.length > 0 && (pr.body.match(ACCURACY_SUMMARY)?.length ?? 0) < 2)
    problems.push(
      `This PR changes the image reader (${reader.join(', ')}): run \`pnpm accuracy\` before and ` +
        'after the change and paste both summaries ("Reading accuracy, <model>: N of M passed") ' +
        'into the PR body (ADR 24).',
    )
  return problems
}

function fromGitHub(): PullRequest {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH!, 'utf8'))
  const pr = event.pull_request
  const repo = process.env.GITHUB_REPOSITORY!
  const gh = (path: string) =>
    execFileSync('gh', ['api', '--paginate', path, '--jq', '.[]'], { encoding: 'utf8' })
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  return {
    title: pr.title,
    branch: pr.head.ref,
    body: pr.body ?? '',
    commitMessages: gh(`repos/${repo}/pulls/${pr.number}/commits?per_page=100`).map(
      (c: { commit: { message: string } }) => c.commit.message,
    ),
    files: gh(`repos/${repo}/pulls/${pr.number}/files?per_page=100`).map(
      (f: { filename: string }) => f.filename,
    ),
  }
}

if (import.meta.main) {
  const problems = checkPr(fromGitHub())
  for (const problem of problems) console.error(`- ${problem}`)
  process.exit(problems.length ? 1 : 0)
}
