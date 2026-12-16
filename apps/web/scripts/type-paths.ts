// The decision behind check-type-paths.mjs, kept free of I/O so tests can call it directly.
import { join, relative, resolve, sep } from 'node:path'

export type TsConfigPaths = { compilerOptions?: { paths?: Record<string, string[]> } }

export type EscapeVerdict =
  | { kind: 'none' }
  // Every escaped path sits in the node_modules of a parent checkout of this repo, as in a
  // worktree nested inside the main checkout (`.claude/worktrees/<id>`).
  | { kind: 'nested'; parents: string[] }
  // A stray node_modules outside any parent checkout of this repo, such as ~/node_modules
  // (DEV-99), even when that folder is some other git repo (dotfiles in git).
  | { kind: 'stray'; strays: string[] }

const isOutside = (from: string, path: string) => relative(from, path).startsWith('..')

/** The absolute paths in the generated tsconfigs' `paths` that point outside `repoDir`. */
export function findEscapedTypePaths(
  repoDir: string,
  buildDir: string,
  configs: TsConfigPaths[],
): string[] {
  const escaped = new Set<string>()
  for (const config of configs) {
    for (const targets of Object.values(config.compilerOptions?.paths ?? {})) {
      for (const target of targets) {
        const absolute = resolve(buildDir, target)
        if (isOutside(repoDir, absolute)) escaped.add(absolute)
      }
    }
  }
  return [...escaped]
}

/** The folder whose node_modules holds `path`, or `path` itself when it is in none. */
export const strayFolder = (path: string) => path.split(`${sep}node_modules${sep}`)[0] ?? path

const isAncestor = (ancestor: string, dir: string) => ancestor !== dir && !isOutside(ancestor, dir)

/**
 * Nested when every escaped path sits in the node_modules of an ancestor of `repoDir` that is
 * this repo's main checkout: its `.git` is `gitCommonDir`, the absolute path that
 * `git rev-parse --git-common-dir` prints in `repoDir`. Any other git repo above `repoDir`, such
 * as a home folder kept in git, doesn't count.
 */
export function classifyEscape(
  repoDir: string,
  escaped: string[],
  gitCommonDir: string,
): EscapeVerdict {
  if (escaped.length === 0) return { kind: 'none' }
  const folders = [...new Set(escaped.map(strayFolder))]
  const isMainCheckout = (folder: string) => resolve(join(folder, '.git')) === resolve(gitCommonDir)
  const strays = folders.filter((folder) => !isAncestor(folder, repoDir) || !isMainCheckout(folder))
  if (strays.length > 0) return { kind: 'stray', strays }
  return { kind: 'nested', parents: folders }
}
