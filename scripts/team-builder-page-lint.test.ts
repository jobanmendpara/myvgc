// Tests the lint rule in eslint.config.js that keeps a page's TeamBuilder inside TeamBuilderPage
// (MYVGC-645), through ESLint with the repo's own config. Run with `pnpm test:scripts`.
import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const eslint = new ESLint({ cwd: root })

/** The messages of the wrapper rule for a page with this template. */
async function lintPage(template: string) {
  const [result] = await eslint.lintText(`<template>\n${template}\n</template>\n`, {
    filePath: join(root, 'apps/web/app/pages/teams/new/example.vue'),
  })
  return result!.messages
    .filter((message) => message.ruleId === 'vue/no-restricted-syntax')
    .map((message) => message.message)
}

describe('a page holding a TeamBuilder', () => {
  test.each([
    ['in a plain div', '<div class="max-w-3xl"><TeamBuilder /></div>'],
    ['at the top of the page', '<TeamBuilder />'],
    ['beside a TeamBuilderPage', '<div><TeamBuilderPage /><TeamBuilder /></div>'],
    ['written in kebab case', '<div><team-builder /></div>'],
    ['loaded lazily', '<div><LazyTeamBuilder /></div>'],
  ])('is flagged when it is %s', async (_, template) => {
    expect(await lintPage(template)).toEqual([expect.stringContaining('TeamBuilderPage')])
  })

  test.each([
    ['directly', '<TeamBuilderPage><TeamBuilder /></TeamBuilderPage>'],
    ['further down', '<TeamBuilderPage><div><TeamBuilder v-if="x" /></div></TeamBuilderPage>'],
    ['in kebab case', '<team-builder-page><team-builder /></team-builder-page>'],
  ])('passes when TeamBuilderPage wraps it %s', async (_, template) => {
    expect(await lintPage(template)).toEqual([])
  })
})
