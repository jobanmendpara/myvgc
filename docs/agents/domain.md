# Domain docs

How the engineering skills read this repo's domain documentation.

## Before exploring, read these

- `CONTEXT.md` at the repo root: the glossary (Team, Pokémon build, Round, never "Match", and so on). It keeps this name; it is not renamed `GLOSSARY.md`.
- `docs/adr/`: the decisions. Read the ones that touch the area you're about to work in.
- `apps/web/DESIGN.md`: the design language. Read it before UI work, and update it in the PR that changes the design.
- `docs/wiki/`: how the project got here, by date. It is history, not rules; `docs/wiki/index.md` lists the pages.

If one of these doesn't cover your topic, carry on without it.

## Use the glossary's vocabulary

Name things with the terms in `CONTEXT.md`, in issue titles, code, tests, UI text and commits. Don't drift to a synonym the glossary rules out.

## Flag ADR conflicts

If your work goes against an ADR, say so, and record a new ADR rather than drifting silently.
