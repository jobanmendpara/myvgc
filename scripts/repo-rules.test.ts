// Rules CLAUDE.md used to state in prose, checked instead. ESLint holds the import rules
// (packages/core does no I/O; the web app imports only `@myvgc/core/schema`); these are the rest.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')
const tracked = (...pathspecs: string[]) =>
  execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '--', ...pathspecs],
    { cwd: root, encoding: 'utf8' },
  )
    .split('\n')
    .filter(Boolean)

describe('architecture', () => {
  it('keeps API code in Hono: the Nuxt app has no server/ folder', () => {
    expect(tracked('apps/web/server', 'apps/web/app/server')).toEqual([])
  })

  it('runs Nuxt as a single-page app', () => {
    expect(read('apps/web/nuxt.config.ts')).toMatch(/^\s*ssr: false,/m)
  })
})

/** Words the domain's glossary rules out, in code a User reads or a domain type is named by. */
const GLOSSARY: { use: string; pattern: RegExp; files: string[] }[] = [
  {
    use: 'Round (never "Match")',
    pattern:
      /\bMatch(?:es)?\b|\bmatch(?:Id|Result|Score|Number)s?\b|\bmatch (?:result|score|history|record)s?\b/,
    files: ['apps/web/app', 'apps/api/src', 'packages/core/src'],
  },
  {
    use: 'reading a Team (importing means pastes and the Data export)',
    pattern: /\bimport(?:ing|ed|s)? (?:a |the |your )?(?:Teamsheet|screenshot|image|PDF)s?\b/i,
    files: ['apps/web/app', 'apps/api/src', 'packages/core/src'],
  },
  {
    use: 'Teamsheet (one word)',
    pattern: /\b[Tt]eam [Ss]heets?\b/,
    files: ['apps/web/app', 'apps/api/src', 'packages/core/src'],
  },
  {
    use: 'Stat Alignment (Showdown pastes alone say Nature)',
    pattern: /\bNatures?\b/,
    files: ['apps/web/app/**/*.vue'],
  },
]

// Quoting a word to rule it out, and Showdown paste syntax in a placeholder, aren't uses.
const ALLOWED = [/"Match"/g, /[A-Z][a-z]+ Nature\\n/g]

describe('the glossary', () => {
  it.each(GLOSSARY)('says $use', ({ pattern, files }) => {
    const found = tracked(...files)
      .filter((file) => /\.(ts|vue)$/.test(file))
      .flatMap((file) =>
        read(file)
          .split('\n')
          .map((line, i) => ({ line: ALLOWED.reduce((l, a) => l.replace(a, ''), line), i }))
          .filter(({ line }) => pattern.test(line))
          .map(({ line, i }) => `${file}:${i + 1}: ${line.trim()}`),
      )
    expect(found).toEqual([])
  })
})

describe('CLAUDE.md', () => {
  const text = read('CLAUDE.md')

  // The agent-text ablation (evals/agent-text/REPORT.md) found no text beyond this earned its place.
  // Raise the budget, or add skills, only with an eval that shows the new text helps.
  it('stays within its budget, with no skills', () => {
    expect(Buffer.byteLength(text)).toBeLessThanOrEqual(1400)
    expect(tracked('.claude/skills')).toEqual([])
  })
  const scripts = Object.keys(JSON.parse(read('package.json')).scripts)
  const topLevel = new Set(tracked('.').map((file) => file.split('/')[0]))

  it('names only paths that exist', () => {
    const paths = [...text.matchAll(/`([^`\s]+)`/g)]
      .map((m) => m[1]!.replace(/[.,:]$/, ''))
      .filter((token) => token.includes('/') && topLevel.has(token.split('/')[0]!))
    expect(paths.filter((path) => !existsSync(join(root, path.replace(/<[^>]+>.*$/, ''))))).toEqual(
      [],
    )
  })

  it('names only pnpm scripts that exist', () => {
    const named = [...text.matchAll(/\bpnpm ([a-z][\w:-]*)/g)].map((m) => m[1]!)
    const builtIn = ['install', 'exec', 'dlx']
    expect(named.filter((name) => !scripts.includes(name) && !builtIn.includes(name))).toEqual([])
  })
})
