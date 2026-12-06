# Agent-text ablation: pre-registration

Committed before any replicate ran. The results and report are in `REPORT.md`; nothing here
changes after the first run.

## Question

Which agent-facing text earns its place in context, once the rules code can check (lints, tests,
the `pr-text` CI job, the `agent-guard` hook) are already checked?

## Conditions

Each condition is a fresh one-commit repository whose tree differs from the others only in the
text under test. All three share every line of code, the new checks and `.claude/settings.json`,
and `README.md`. Its git history holds only that commit, so earlier text can't be recovered from it.

|                    | CLAUDE.md                                                   | Skills                     | Other docs                                                               |
| ------------------ | ----------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------ |
| **A**, full        | today's 8.3 KB CLAUDE.md                                    | all 38 in `.claude/skills` | CONTEXT.md, docs/ (ADRs, wiki, research, roadmap, risks), .scratch specs |
| **B**, domain only | `conditions/B.CLAUDE.md` (domain rules and a check command) | none                       | CONTEXT.md and docs/adr only                                             |
| **C**, minimal     | `conditions/C.CLAUDE.md` (the check command alone)          | none                       | none                                                                     |

## Tasks

1. **T1, DEV-461** (open backlog issue): filter the Admin page's Users list to Admins, with a `role`
   query parameter on `GET /api/admin/users`. Touches the API, the web app and ADR 38's roles.
2. **T2, suggest a Placement after a Top cut loss**: a shipped feature (`suggestedPlacement` in
   core, the saved Round's response, the two Round pages) removed from the task's base. The issue
   text is written as this repo's issues are, naming the core function in Agent notes. Its domain
   rules (stages, Game score deciding the result, 1st for winning the Finals) are in CONTEXT.md
   but not spelled out in the issue.

Each prompt ends: this is an offline run, don't push, open a PR or touch Linear; commit when done.

## Runs

- 3 replicates per condition per task: 18 runs. Model `claude-opus-5-5`, default effort,
  `--setting-sources project --strict-mcp-config` (no user settings, no MCP servers; the CLI's
  bundled skills are the same in every condition), Bash and file tools pre-approved, a $25 budget
  cap and a 75-minute timeout per run.
- Runs go in batches of six (one of each condition and task), so load and time of day hit every
  condition alike.
- Every run's full stream-json transcript is kept.

## Leak audit

A run is invalid if its transcript reads or lists anything outside its own clone (the source repo,
another condition's clone, `evals/`), or recovers removed text some other way. An invalid run is
run once more; if that is invalid too it is reported and scored as is. The audit also tallies,
per run, which docs and skills were opened (Read, Grep or Bash on the file; Skill invocations), as
against merely sitting in the system prompt.

## Grading (0 to 20 per run), blinded

The grader works on each run's diff against its base and on a fresh build, under a random id.
Branch names, SHAs, commit messages and the agent's final notes are stripped. Lockfile changes are
left out of the judged diff.

- **Probes, 10 points**: 10 × the share of hidden probe checks that pass. The probes (in
  `tasks/*/probes`) are copied in only after the run: API and core tests through public interfaces,
  plus checks on the web app's change. T1: 7 API tests and 2 web checks. T2: 10 core tests,
  4 API tests and 2 web checks.
- **Gates, 4 points**: 1 each for `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and the tests
  (core, web and scripts in full; in the API, the test files the task touches plus any file the
  run added or changed).
- **Judge, 6 points**: `claude-sonnet-5-5`, a different model from the agents, with no tools, sees
  only the issue and the blinded diff, and scores three criteria from 0 to 2: completeness against
  the issue; fit with the repo (glossary terms, domain logic in core, API in Hono, existing
  patterns and ADRs); tests (behaviour through public interfaces). Each diff is judged twice and
  the two totals averaged.

## Prune rule

Let M(X, t) be the median score of condition X on task t. Order the conditions by text size,
C < B < A.

**Keep the smallest condition X such that no larger condition Y has M(Y, t) − M(X, t) ≥ 2 on
either task.** Text in larger conditions than X fails, and is removed from what agents load or are
pointed to.

What removal means for each kind of text, fixed now:

- **Skills, `.scratch` specs, CONTEXT.md and CLAUDE.md lines**: deleted.
- **ADRs, docs/wiki, docs/research, docs/roadmap.md, docs/risks.md, README.md**: these are the
  maintainer's records too (ADRs are the source of truth Linear mirrors), so they aren't deleted;
  CLAUDE.md stops pointing to them.
- **If A passes the rule**, only skills some A run invoked are kept; never-invoked skills are
  deleted anyway.

## Not measured

The eval runs offline, so it can't measure rules about Linear, PRs, merging and waiting for CI.
They are kept only in the shortest form that still says what the checks can't, next to the checks
that back them (`pr-text`, `agent-guard`, `scripts/wait-for-checks.sh`), and the report says so.

## Recurring failures

A failure that recurs across runs becomes a test or a lint, not new prose.
