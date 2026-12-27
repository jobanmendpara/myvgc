import type { FullConfig, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter'

type Outcome = 'passed' | 'failed' | 'skipped'

/**
 * Logs how far the run has got before each test starts, and once more when the run ends
 * (MYVGC-925).
 *
 * A test counts once per project. It has completed only after its last attempt, so one that passes
 * on a retry counts as passed. Tests still running are not completed. It prints between the `list`
 * reporter's lines, which needs that reporter not to redraw them: see `smoke` in package.json.
 */
export default class ProgressReporter implements Reporter {
  private total = 0
  private readonly outcomes = new Map<string, Outcome>()

  onBegin(_config: FullConfig, suite: Suite) {
    this.total = suite.allTests().length
  }

  onTestBegin() {
    this.print()
  }

  onTestEnd(test: TestCase, result: TestResult) {
    if (result.status === 'skipped') this.outcomes.set(test.id, 'skipped')
    else if (result.status === test.expectedStatus) this.outcomes.set(test.id, 'passed')
    // A failed attempt with a retry to come is not the test's result yet.
    else if (result.status !== 'interrupted' && result.retry >= test.retries)
      this.outcomes.set(test.id, 'failed')
  }

  onEnd() {
    this.print()
  }

  private print() {
    const counts = { passed: 0, failed: 0, skipped: 0 }
    for (const outcome of this.outcomes.values()) counts[outcome]++
    const width = String(this.total).length
    const line = (label: string, count: number) =>
      `${`${label}:`.padEnd(12)}${String(count).padStart(width)}`
    process.stdout.write(
      [
        '──── Smoke test progress ────',
        line('Total', this.total),
        line('Completed', this.outcomes.size),
        line('Passed', counts.passed),
        line('Failed', counts.failed),
        line('Skipped', counts.skipped),
        '─────────────────────────────',
        '',
      ].join('\n'),
    )
  }
}
