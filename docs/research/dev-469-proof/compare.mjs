// Compare two outputs of layer.mjs: what each names-list table gains, loses or changes.
// Usage: node compare.mjs <a.json> <b.json>
import fs from 'node:fs'

const [a, b] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')))
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y)
const report = {}
for (const key of ['species', 'moves', 'items', 'abilities', 'abilitiesBySpecies', 'baseStats', 'moveNumbers', 'text', 'greninjite', 'learnsetCount', 'removed']) {
  const x = a[key] ?? {}
  const y = b[key] ?? {}
  if (typeof x !== 'object' || Array.isArray(x) || key === 'greninjite' || key === 'removed') {
    if (!same(x, y)) report[key] = { from: x, to: y }
    continue
  }
  const added = Object.keys(y).filter((k) => !(k in x))
  const removed = Object.keys(x).filter((k) => !(k in y))
  const changed = Object.keys(y).filter((k) => k in x && !same(x[k], y[k]))
  if (added.length || removed.length || changed.length) {
    report[key] = {
      added,
      removed,
      changed: Object.fromEntries(changed.map((k) => [k, { from: x[k], to: y[k] }])),
    }
  }
}
console.log(JSON.stringify(report, null, 1))
