import type { FullConfig, Suite, TestCase, TestResult } from '@playwright/test/reporter'
import { afterEach, expect, test, vi } from 'vitest'
import ProgressReporter from '../progress-reporter.ts'

afterEach(() => vi.restoreAllMocks())

const testCase = (id: string, retries = 1) =>
  ({ id, retries, expectedStatus: 'passed' }) as TestCase
const attempt = (status: TestResult['status'], retry = 0) => ({ status, retry }) as TestResult

/** A reporter for a run of `tests`, and the counts in the block it prints as a test starts. */
function run(tests: TestCase[]) {
  const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true)
  const reporter = new ProgressReporter()
  reporter.onBegin({} as FullConfig, { allTests: () => tests } as Suite)
  const counts = () => {
    reporter.onTestBegin()
    const block = String(write.mock.lastCall?.[0])
    return Object.fromEntries(
      [...block.matchAll(/^(\w+): +(\d+)$/gm)].map(([, label, count]) => [label, Number(count)]),
    )
  }
  return { reporter, counts }
}

test('counts what has completed, and not what is still to finish', () => {
  const tests = ['a', 'b', 'c', 'd', 'e'].map((id) => testCase(id))
  const { reporter, counts } = run(tests)
  expect(counts()).toEqual({ Total: 5, Completed: 0, Passed: 0, Failed: 0, Skipped: 0 })

  reporter.onTestEnd(tests[0]!, attempt('passed'))
  reporter.onTestEnd(tests[1]!, attempt('skipped'))
  reporter.onTestEnd(tests[2]!, attempt('failed', 1))
  reporter.onTestEnd(tests[3]!, attempt('timedOut', 1))
  expect(counts()).toEqual({ Total: 5, Completed: 4, Passed: 1, Failed: 2, Skipped: 1 })
})

test('counts a retried test once, by its last attempt', () => {
  const tests = [testCase('a'), testCase('b')]
  const { reporter, counts } = run(tests)

  reporter.onTestEnd(tests[0]!, attempt('failed'))
  reporter.onTestEnd(tests[1]!, attempt('timedOut'))
  expect(counts()).toMatchObject({ Completed: 0, Failed: 0 })

  reporter.onTestEnd(tests[0]!, attempt('passed', 1))
  reporter.onTestEnd(tests[1]!, attempt('failed', 1))
  expect(counts()).toMatchObject({ Completed: 2, Passed: 1, Failed: 1 })
})
