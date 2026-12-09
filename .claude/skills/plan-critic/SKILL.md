---
name: plan-critic
description: Check a spec, ticket breakdown or implementation plan against the glossary, ADRs, CLAUDE.md rules and the code before anything is built. Use when the user wants a plan stress-tested against the repo, or before /implement.
---

Find what a plan gets wrong before anyone writes code. It is the independent counterpart to "grilling": a fresh agent reads the repo, so it catches what the maintainer and the author both missed.

## Process

Start one **critic subagent** with a fresh context window. It is read-only: it edits nothing and writes no issues. Give it pointers only, not a summary or a defence of the plan: the spec or issue reference (or file path), and the plan's text if it isn't on the tracker. Don't explain decisions to it.

Its brief:

1. Read the plan, and the issue or spec it came from.
2. Read `CONTEXT.md`, the ADRs in the area the plan touches (`docs/adr/`), and CLAUDE.md's working rules.
3. Open the code the plan cites, and the code it should have cited. Check every claim the plan makes about existing code.
4. Check, citing evidence for each finding:
   - **Language**: terms that conflict with `CONTEXT.md` (for example "Match" instead of "Round"), or new terms that need a glossary entry.
   - **Decisions**: contradictions with an ADR, or a change that goes against one without a new ADR.
   - **Placement**: domain logic that belongs in `packages/core` (no I/O) but is planned elsewhere; API code planned outside `apps/api`; anything planned in Nuxt's `server/`.
   - **Reuse**: an existing helper, schema, component or script that already does the job.
   - **Testing**: seams that aren't public interfaces (ADR 13), or acceptance criteria no code change could break.
   - **Reading changes**: a plan that touches the image reader's instructions, `seenTeamSchema`, the default model or image shrinking without a `pnpm accuracy` step (ADR 24).
   - **Risky paths**: migrations, `docs/adr/`, reading fixtures or `.github/` changes, which hold the PR for the maintainer's `approved` label.
   - **Scope**: requirements the plan leaves out, or work it adds beyond them.
5. Classify each finding:
   - `fix`: the right change is clear from the code or the rules, and needs no decision.
   - `ask`: needs the maintainer's decision; give the options and a recommendation.

It returns exactly:

```
VERDICT: SOUND | REVISE

FINDINGS
- [fix|ask] <plan section or file:line>: <what is wrong>. Evidence: <file:line or doc>. Change: <the plan change, or for ask: options and a recommendation>

CHECKED
- <one line per area above that it checked and found sound>
```

"SOUND" means no findings. It doesn't pad or praise.

## Report

Show the verdict and each finding. Show `fix` findings as "will be applied unless you say otherwise" and `ask` findings as questions with a recommendation. Apply accepted changes to the plan yourself, and nothing else. Don't start the build.
