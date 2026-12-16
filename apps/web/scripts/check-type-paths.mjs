// Fails when the type paths Nuxt generated point outside this repo.
//
// Nuxt resolves some packages for its tsconfig paths (vite/client, @vue/runtime-core, defu and
// others) by walking up from apps/web/node_modules. pnpm doesn't put them there, so a stray
// node_modules folder in a parent directory, such as ~/node_modules, wins and typecheck runs
// against its old Vue and Vite types. Local results then differ from CI (DEV-99).
//
// A worktree nested inside the main checkout (`.claude/worktrees/<id>`) resolves them from the
// parent checkout's node_modules instead. That is another checkout of this repo, so the guard
// says so and lets typecheck go on (#877). The decision lives in type-paths.ts.
import { execFileSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyEscape, findEscapedTypePaths } from './type-paths.ts'

const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoDir = resolve(webDir, '../..')
const buildDir = resolve(webDir, '.nuxt')

const configs = ['app', 'server', 'shared', 'node'].map((name) =>
  JSON.parse(readFileSync(resolve(buildDir, `tsconfig.${name}.json`), 'utf8')),
)
const escaped = findEscapedTypePaths(repoDir, buildDir, configs)
// The main checkout's .git for a worktree; this checkout's own .git otherwise, or without git.
function gitCommonDir() {
  try {
    const dir = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: repoDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return realpathSync(dir.trim())
  } catch {
    return join(repoDir, '.git')
  }
}
const verdict = classifyEscape(repoDir, escaped, gitCommonDir())

if (verdict.kind === 'nested') {
  console.log(
    `Note: this worktree is nested inside ${verdict.parents.join(', ')}, and some types resolved from there (${escaped.length} paths). Results can differ from CI if its node_modules is stale.`,
  )
} else if (verdict.kind === 'stray') {
  console.error(
    'Nuxt resolved these types from outside the repo, so typecheck would differ from CI:',
  )
  for (const path of escaped) console.error(`  ${path}`)
  for (const stray of verdict.strays) {
    console.error(`Move ${join(stray, 'node_modules')} out of the way, then rerun.`)
  }
  process.exit(1)
}
