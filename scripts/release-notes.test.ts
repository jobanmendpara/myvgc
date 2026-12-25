// Tests .github/scripts/release-notes.sh, which writes the GitHub release for an automatic release
// (MYVGC-627), through its command line: real `git` in a repository built for each case, and a stub
// `gh` first on PATH. Run with `pnpm test:scripts`.
import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const script = join(import.meta.dirname, '..', '.github', 'scripts', 'release-notes.sh')

// `gh api …/releases` prints RELEASES, one `tag<TAB>author` per line, as the script's --jq would.
// `gh release create` keeps its arguments in GH_CREATE and the notes it was given in GH_NOTES.
// GH_FAIL names a command, such as "release create", that fails.
const GH_STUB = `#!/usr/bin/env bash
if [[ "$1 $2" == "\${GH_FAIL:-}" || $1 == "\${GH_FAIL:-}" ]]; then echo 'gh: HTTP 403' >&2; exit 1; fi
case "$1 $2" in
  'api --paginate') printf '%s' "\${RELEASES:-}" ;;
  'release create')
    printf '%s\\n' "$@" >"$GH_CREATE"
    while (($#)); do
      if [[ $1 == --notes-file ]]; then cp "$2" "$GH_NOTES"; fi
      shift
    done
    ;;
  *) echo "unexpected: gh $*" >&2; exit 64 ;;
esac
`

const CORRECTIONS = 'packages/core/src/balance-corrections.ts'
const COMMITS = 'packages/core/data/showdown/commits.json'
const BOT = 'github-actions[bot]'

const commitsJson = (champions: string, frozen = 'f'.repeat(40)) =>
  JSON.stringify({ champions, championsregmc: frozen })

const OLD = 'a'.repeat(40)
const NEW = 'b'.repeat(40)

let root: string
let worlds = 0

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'release-notes-'))
  writeFileSync(join(root, 'gh'), GH_STUB)
  chmodSync(join(root, 'gh'), 0o755)
})
afterAll(() => rmSync(root, { recursive: true, force: true }))

/** A repository whose `main` already has the data pinned and tagged v0.3.0. */
function world() {
  const folder = join(root, `world-${worlds++}`)
  const repo = join(folder, 'repo')
  mkdirSync(repo, { recursive: true })
  const git = (...args: string[]) =>
    execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim()
  git('init', '--quiet', '--initial-branch=main')
  git('config', 'user.name', 'A person')
  git('config', 'user.email', 'person@example.com')
  git('config', 'commit.gpgsign', 'false')
  git('config', 'tag.gpgsign', 'false')

  const write = (files: Record<string, string>) => {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(repo, file)), { recursive: true })
      writeFileSync(join(repo, file), `${text}\n`)
    }
    git('add', '--all')
  }

  /** A pull request merged into main the way GitHub does it, with a merge commit. */
  function merge(pr: number, title: string, files: Record<string, string> = {}) {
    git('checkout', '--quiet', '-b', `pr-${pr}`)
    write({ [`pr-${pr}.txt`]: title, ...files })
    git('commit', '--quiet', '-m', `Work on ${pr}`)
    git('checkout', '--quiet', 'main')
    git(
      'merge',
      '--quiet',
      '--no-ff',
      `pr-${pr}`,
      '-m',
      `Merge pull request #${pr} from owner/pr-${pr}`,
      '-m',
      title,
    )
    return git('rev-parse', 'HEAD')
  }
  /** A tag as Auto-release makes it, or with `by`, as a person does. */
  const tag = (name: string, by = BOT) =>
    git('-c', `user.name=${by}`, 'tag', '-a', name, '-m', name)

  write({ [COMMITS]: commitsJson(OLD), [CORRECTIONS]: 'none' })
  git('commit', '--quiet', '-m', 'Start')
  tag('v0.3.0')

  function run(env: Record<string, string>) {
    const create = join(folder, 'create')
    const notes = join(folder, 'notes')
    rmSync(create, { force: true })
    rmSync(notes, { force: true })
    let code = 0
    let output: string
    try {
      output = execFileSync(script, {
        cwd: repo,
        encoding: 'utf8',
        stdio: 'pipe',
        env: {
          PATH: `${root}:${process.env.PATH}`,
          REPO: 'owner/myvgc',
          GH_CREATE: create,
          GH_NOTES: notes,
          ...env,
        },
      })
    } catch (error) {
      const failed = error as { status: number; stdout: string; stderr: string }
      code = failed.status
      output = failed.stdout + failed.stderr
    }
    return {
      code,
      output,
      created: existsSync(create) ? readFileSync(create, 'utf8').trim().split('\n') : null,
      notes: existsSync(notes) ? readFileSync(notes, 'utf8') : '',
    }
  }

  return { git, write, merge, tag, run }
}

const releases = (...rows: [string, string][]) =>
  rows.map(([tag, by]) => `${tag}\t${by}\n`).join('')

describe('release-notes.sh', () => {
  test('creates the release for the tag on the commit, listing the pull requests merged', () => {
    const { merge, tag, run } = world()
    merge(12, 'Fix the picker (MYVGC-1)')
    const sha = merge(13, 'Add a page (MYVGC-2)')
    tag('v0.3.1')

    const result = run({ SHA: sha })

    expect(result.code).toBe(0)
    expect(result.created?.slice(0, 3)).toEqual(['release', 'create', 'v0.3.1'])
    expect(result.created).toEqual(expect.arrayContaining(['--verify-tag', '--latest=false']))
    expect(result.notes).toContain('ghcr.io/owner/myvgc:0.3.1')
    expect(result.notes).toContain('## Changes since v0.3.0')
    expect(result.notes).toContain('- Add a page (MYVGC-2) (#13)')
    expect(result.notes).toContain('- Fix the picker (MYVGC-1) (#12)')
    expect(result.notes).toContain('**Merged work.**')
    expect(result.notes).not.toContain('Data bump')
    expect(result.notes).not.toContain('Balance-corrections')
  })

  test('takes a tag in place of a commit, as for a run by hand', () => {
    const { merge, tag, run } = world()
    merge(12, 'A change')
    tag('v0.3.1')
    merge(13, 'A later change')

    const result = run({ TAG: 'v0.3.1' })

    expect(result.created?.[2]).toBe('v0.3.1')
    expect(result.notes).toContain('A change (#12)')
    expect(result.notes).not.toContain('A later change')
  })

  test("names a Data bump's Showdown commits before and after", () => {
    const { merge, tag, run } = world()
    merge(20, 'Data bump: Showdown bbbbbbbb', { [COMMITS]: commitsJson(NEW) })
    tag('v0.3.1')

    const { notes } = run({ TAG: 'v0.3.1' })

    expect(notes).toContain('**Data bump.**')
    expect(notes).toContain(
      `\`champions\`: [\`aaaaaaaa\` → \`bbbbbbbb\`](https://github.com/smogon/pokemon-showdown/compare/${OLD}...${NEW})`,
    )
    // A frozen Regulation's commit didn't move.
    expect(notes).not.toContain('championsregmc')
  })

  test('names a Regulation that is new to the data', () => {
    const { merge, tag, run } = world()
    merge(20, 'Data bump', {
      [COMMITS]: JSON.stringify({ champions: OLD, championsregmc: 'f'.repeat(40), next: NEW }),
    })
    tag('v0.3.1')

    expect(run({ TAG: 'v0.3.1' }).notes).toContain('- `next`: new, at `bbbbbbbb`')
  })

  test('names the pull request that changed the Balance corrections', () => {
    const { merge, tag, run } = world()
    merge(30, 'Unrelated')
    merge(31, 'Rock Slide flinches 20% of the time', { [CORRECTIONS]: 'rockslide' })
    tag('v0.3.1')

    const { notes } = run({ TAG: 'v0.3.1' })

    const kind = notes.slice(0, notes.indexOf('## Changes since'))
    expect(kind).toContain('**Balance-corrections change.**')
    expect(kind).toContain('- Rock Slide flinches 20% of the time (#31)')
    expect(kind).not.toContain('Unrelated')
  })

  test('names the commit that changed the Balance corrections without a pull request', () => {
    const { git, write, tag, run } = world()
    write({ [CORRECTIONS]: 'x' })
    git('commit', '--quiet', '-m', 'Correct a number')
    tag('v0.3.1')

    const sha = git('rev-parse', 'HEAD')
    expect(run({ TAG: 'v0.3.1' }).notes).toContain(`- Correct a number (${sha})`)
  })

  test('says when Sprites or Item icons changed', () => {
    const { merge, tag, run } = world()
    merge(40, 'Add missing pictures', { 'apps/web/public/sprites/mew.png': 'png' })
    tag('v0.3.1')

    expect(run({ TAG: 'v0.3.1' }).notes).toContain('**Sprites and Item icons.**')
  })

  test("keeps a title's @ name from mentioning anyone", () => {
    const { merge, tag, run } = world()
    merge(50, 'Bump @pkmn/dex for @someone and `@myvgc/core`')
    tag('v0.3.1')

    expect(run({ TAG: 'v0.3.1' }).notes).toContain(
      '- Bump `@pkmn/dex` for `@someone` and `@myvgc/core` (#50)',
    )
  })

  describe('the release it compares with', () => {
    function threeReleases() {
      const w = world()
      for (const patch of [1, 2, 3]) {
        w.merge(patch, `Change ${patch}`)
        w.tag(`v0.3.${patch}`)
      }
      return w
    }

    test('is the previous tag before any automatic release has notes', () => {
      const { run } = threeReleases()
      const { notes } = run({ TAG: 'v0.3.3', RELEASES: releases(['v0.3.0', 'maintainer']) })

      expect(notes).toContain('## Changes since v0.3.2')
      expect(notes).not.toContain('Change 2')
    })

    // A tag whose release job was cancelled, or whose notes failed, has no GitHub release.
    test('is the previous GitHub release after that, so no change goes unlisted', () => {
      const { run } = threeReleases()
      const { notes } = run({
        TAG: 'v0.3.3',
        RELEASES: releases(['v0.3.1', BOT], ['v0.3.0', 'maintainer']),
      })

      expect(notes).toContain('## Changes since v0.3.1')
      expect(notes).toContain('Change 2')
      expect(notes).toContain('Change 3')
      expect(notes).not.toContain('Change 1')
    })

    test('leaves out later releases and pre-releases', () => {
      const { git, run } = threeReleases()
      git('tag', '-a', 'v0.3.2-hotfix.1', '-m', 'hotfix', 'v0.3.2')

      const { notes } = run({
        TAG: 'v0.3.2',
        RELEASES: releases(['v0.3.3', BOT], ['v0.3.2-hotfix.1', 'maintainer']),
      })

      expect(notes).toContain('## Changes since v0.3.1')
    })
  })

  test('leaves a release the maintainer already wrote', () => {
    const { merge, tag, run } = world()
    merge(12, 'A change')
    tag('v0.3.1')

    const result = run({ TAG: 'v0.3.1', RELEASES: releases(['v0.3.1', 'maintainer']) })

    expect(result).toMatchObject({ code: 0, created: null })
    expect(result.output).toContain('v0.3.1 already has a GitHub release')
  })

  test('writes nothing for a commit without a release tag', () => {
    const { merge, run } = world()
    const sha = merge(12, 'A change')

    const result = run({ SHA: sha })

    expect(result).toMatchObject({ code: 0, created: null })
    expect(result.output).toContain('made no release tag')
  })

  // Auto-release reuses a tag the maintainer pushed on the commit first.
  test('writes nothing for a release the maintainer tagged', () => {
    const { merge, tag, run } = world()
    const sha = merge(12, 'A change')
    tag('v0.4.0', 'A person')

    expect(run({ SHA: sha })).toMatchObject({ code: 0, created: null })
  })

  test("takes Auto-release's tag over one the maintainer added to the same commit", () => {
    const { merge, tag, run } = world()
    const sha = merge(12, 'A change')
    tag('v0.3.1')
    tag('v0.4.0', 'A person')

    expect(run({ SHA: sha }).created?.[2]).toBe('v0.3.1')
  })

  test.each(['api', 'release create'])('fails when GitHub refuses %s', (GH_FAIL) => {
    const { merge, tag, run } = world()
    merge(12, 'A change')
    tag('v0.3.1')

    expect(run({ TAG: 'v0.3.1', GH_FAIL })).toMatchObject({ code: 1, created: null })
  })
})
