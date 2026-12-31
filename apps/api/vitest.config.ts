import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Test files share a worker's modules, and so its test databases (test/db.ts). A file that
    // changes a global, such as fake timers or a stubbed fetch, puts it back after each test.
    isolate: false,
    // PGlite boots a WebAssembly Postgres, which takes a few seconds on a cold start.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
})
