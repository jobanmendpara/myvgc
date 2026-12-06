# Working rules

- **Use the glossary.** Name things with the terms in `CONTEXT.md` (a Round, never a "Match"; a Pokémon build; a Teamsheet) in code, tests, UI text and commits.
- **Domain logic goes in `packages/core`**, which does no I/O. API code goes in Hono (`apps/api`); the web app (`apps/web`, a Nuxt single-page app) presents.
- **Decisions are in `docs/adr/`.** Follow them; if a change goes against one, record a new ADR.
- **Test behaviour through public interfaces** (ADR 13): Vitest unit tests in `packages/core`; API tests through `app.request()` against PGlite, as in `apps/api/test/app.ts`.
- **Check your work** with `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test`, as CI does. `pnpm --filter <package> exec vitest run <file>` runs one test file; the API's whole suite takes minutes.
