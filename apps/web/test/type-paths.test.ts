import { describe, expect, it } from 'vitest'
import { classifyEscape, findEscapedTypePaths, type TsConfigPaths } from '../scripts/type-paths'

const main = '/Users/me/myvgc'
const repoDir = `${main}/.claude/worktrees/877-typecheck`
const buildDir = `${repoDir}/apps/web/.nuxt`
// A worktree's git common dir is the main checkout's .git, so only `main` is this repo's checkout.
const gitCommonDir = `${main}/.git`

describe('The type paths Nuxt generated', () => {
  it('finds none when every path stays inside the repo', () => {
    const configs = [
      {
        compilerOptions: {
          paths: {
            '#imports': ['./imports'],
            'vite/client': ['../../../node_modules/.pnpm/vite@8.3.5/node_modules/vite/client'],
          },
        },
      },
      {},
    ]
    expect(findEscapedTypePaths(repoDir, buildDir, configs)).toEqual([])
  })

  it('finds each path that points outside the repo once', () => {
    const target = '../../../../../../node_modules/vite/client'
    const configs: TsConfigPaths[] = [
      { compilerOptions: { paths: { 'vite/client': [target] } } },
      { compilerOptions: { paths: { 'vite/client': [target], '#imports': ['./imports'] } } },
    ]
    expect(findEscapedTypePaths(repoDir, buildDir, configs)).toEqual([
      `${main}/node_modules/vite/client`,
    ])
  })
})

describe('Judging paths that escape the repo', () => {
  it('passes when nothing escaped, as in the main checkout and CI', () => {
    expect(classifyEscape('/ci/myvgc', [], '/ci/myvgc/.git')).toEqual({ kind: 'none' })
  })

  it('fails for a stray node_modules in a folder that is not a checkout of this repo', () => {
    const escaped = ['/Users/me/node_modules/vite/client.d.ts']
    expect(classifyEscape(repoDir, escaped, gitCommonDir)).toEqual({
      kind: 'stray',
      strays: ['/Users/me'],
    })
  })

  it('fails for a stray node_modules in a parent folder that is some other git repo', () => {
    // Say the home folder holds dotfiles in git: it has a .git, but not this repo's.
    const clone = '/Users/me/myvgc-clone'
    const escaped = ['/Users/me/node_modules/vite/client.d.ts']
    expect(classifyEscape(clone, escaped, `${clone}/.git`)).toEqual({
      kind: 'stray',
      strays: ['/Users/me'],
    })
    expect(classifyEscape(repoDir, escaped, gitCommonDir)).toEqual({
      kind: 'stray',
      strays: ['/Users/me'],
    })
  })

  it('treats the parent checkout of a nested worktree as nested', () => {
    const escaped = [`${main}/node_modules/vite/client.d.ts`, `${main}/node_modules/vite/client`]
    expect(classifyEscape(repoDir, escaped, gitCommonDir)).toEqual({
      kind: 'nested',
      parents: [main],
    })
  })

  it('fails when a stray node_modules turns up beside the parent checkout', () => {
    const escaped = [`${main}/node_modules/vite/client.d.ts`, '/Users/me/node_modules/defu/dist']
    expect(classifyEscape(repoDir, escaped, gitCommonDir)).toEqual({
      kind: 'stray',
      strays: ['/Users/me'],
    })
  })

  it('does not trust a checkout of this repo that is not above the repo', () => {
    const elsewhere = ['/Users/me/other/node_modules/vite/client.d.ts']
    expect(classifyEscape(repoDir, elsewhere, '/Users/me/other/.git')).toEqual({
      kind: 'stray',
      strays: ['/Users/me/other'],
    })
  })

  it('does not decide by the folder name .claude/worktrees', () => {
    const plain = '/Users/me/.claude/worktrees/x'
    const escaped = ['/Users/me/node_modules/vite/client.d.ts']
    expect(classifyEscape(plain, escaped, `${plain}/.git`)).toEqual({
      kind: 'stray',
      strays: ['/Users/me'],
    })
  })
})
