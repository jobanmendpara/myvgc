// Field-by-field check: every in-Champions entry's data fields (functions left out), @pkmn 0.11.0
// against Showdown's files layered at the commit @pkmn imported. Prints the fields that differ.
// Usage: node fields.mjs <repo-with-@pkmn> <showdown-data-dir>
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const [repo, sdData] = process.argv.slice(2)
const here = path.dirname(fileURLToPath(import.meta.url))
const dump = (mode) =>
  JSON.parse(
    execFileSync('node', [path.join(here, 'layer.mjs'), repo, sdData, mode], {
      env: { ...process.env, FULL: '1' },
      maxBuffer: 1 << 28,
    }),
  ).full
const a = dump('pkmn')
const b = dump('layered')
const diffs = {}
for (const kind in a) {
  for (const id in a[kind]) {
    const x = a[kind][id]
    const y = b[kind][id]
    if (!y) {
      ;(diffs[kind] ??= []).push(`${id}: missing`)
      continue
    }
    for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
      // pkmn/ps's import drops these (removeFields); the overlay could too.
      if (['heightm', 'color', 'contestType', 'spritenum', 'rating'].includes(key)) continue
      if (JSON.stringify(x[key]) !== JSON.stringify(y[key])) {
        ;(diffs[kind] ??= []).push(`${id}.${key}`)
      }
    }
  }
}
for (const kind in diffs) console.log(kind, diffs[kind].length, diffs[kind].slice(0, 25).join(' '))
console.log('entries compared:', Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Object.keys(v).length])))
