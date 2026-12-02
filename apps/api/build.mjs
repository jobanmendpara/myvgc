// Bundles the API, including workspace packages and dependencies, into one file
// so the Docker image needs no node_modules at runtime.
import { build } from 'esbuild'

await build({
  // The server, and the command that sets up the Superadmin (ADR 38).
  entryPoints: ['src/server.ts', 'src/superadmin.ts'],
  outdir: 'dist',
  // The two share most of their code, which goes in shared chunks instead of in both.
  splitting: true,
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  sourcemap: true,
  // Some CommonJS dependencies call require(); give the ESM bundle one.
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
})
