---
name: fix-review
description: Fix the findings from a code-review that the maintainer admitted, in a fresh agent that may disagree with a finding, with a cap of two cycles.
disable-model-invocation: true
---

Fix review findings, and only the findings listed. It runs after the "code-review" skill, once the maintainer has said which findings to admit and which to dismiss.

## Scope

- Take the BLOCKING findings and FAIL criteria from the latest review. If none can be found in this conversation or the issue tracker, ask the maintainer to paste them. Don't rebuild them from memory or from the diff.
- Fix only the admitted ones. A dismissed finding is never fixed. Non-blocking findings and UNVERIFIED criteria are not fixed: list them back at the end.

## Cap

Stop and hand back to the maintainer instead of starting another cycle when either is true:

- two fix cycles have already run for this work;
- the new blocking findings are the same ones as the previous cycle's (same file and same problem).

Show both sets of findings and what the fixer reported last time.

## Fix

Start one **fixer subagent** with a fresh context window. Give it pointers, not summaries: the branch or worktree, the spec or issue, and the admitted findings and FAIL criteria verbatim. Its rules:

- Work only on the existing branch. Don't create branches, touch `main`, or widen scope.
- For each finding, read the cited code and decide whether the finding is correct, then make the smallest change that resolves it.
- If a finding is wrong, change no code and report DISAGREE with file:line evidence.
- If a fix needs a decision, an ADR change or work outside the change, don't guess: report CANNOT_FIX and what is needed.
- A finding about missing behaviour or a missing test is not fixed until a test exists and fails without the change (call the Skill tool with "tdd").
- Afterwards run `pnpm typecheck`, `pnpm lint` and the full suite with `scripts/run-tests.sh <scratchpad>/<n>-test.log` (its header says how), and report real results, failures included.
- Leave changes uncommitted for the re-review.

It returns exactly:

```
FIXES
- <file>:<line> | FIXED | DISAGREE | CANNOT_FIX: <what changed, or the reason>

NOT FIXED (out of scope)
- <anything noticed and deliberately left alone, or "none">

CHECKS
- <command and result>
```

## Report

Relay the report. Never overrule a DISAGREE or CANNOT_FIX yourself: show the maintainer the reviewer's finding, the fixer's reason and your recommendation, and let them decide.

When everything is FIXED, call the Skill tool with "code-review" again as a re-review (code-review's Re-review section), then commit. The re-review is the report of its fresh Standards and Spec sub-agents: it has run once the aggregated `## Standards` and `## Spec` sections and a verdict exist. Take the verdict from that report; your own reading of the diff and the checks are not a re-review. When the re-review can't run, hand the changes back uncommitted with the reason, and commit only after a re-review has run.

### Hand-back

Start the fixer in the foreground, as code-review does for its sub-agents, and end your turn only after its FIXES, NOT FIXED and CHECKS report is in your context. Never hand back while a subagent you started is still running.

Every hand-back ends with one line, on the Cap path, the DISAGREE or CANNOT_FIX path and the re-review-then-commit path alike:

```
Re-review: run, verdict <APPROVE|CHANGES_REQUESTED> | not run, because <reason>
```
