// Tries the one-percentage rule on the Champions moves. Usage: node rule.cjs <dir with node_modules>
const root = process.argv[2]
const { Dex } = require(root + '/node_modules/@pkmn/dex')
const modData = require(root + '/node_modules/@pkmn/mods/build/champions/index.js')

// The charted rule: the literal phrase "N% chance".
const NARROW = /\b(\d+)% chance\b/g
// The proposed rule: "N% chance", plus the shortDesc shorthand ("30% burn.", "100% -1 Def.").
const BROAD = /\b(\d+)%(?= chance\b| (?:burn|psn|paralyze|confus|flinch|[-+]\d))/g
// Accuracy stated in the text: Thunder's and Hurricane's "remains at N%", and the OHKO formula.
const ACCURACY = /(?<=\baccuracy remains at |\btarget's level \+ )(\d+)(?=\)?%)/g

const chancesOf = (m) => (m.secondaries ?? []).filter((s) => s.chance !== undefined).map((s) => s.chance)

/** Rewrites one text; returns the new text, or the same text if the rule doesn't apply. */
function rewrite(text, move, pattern) {
  const chances = chancesOf(move)
  let out = text
  const hits = [...text.matchAll(pattern)]
  if (hits.length === 1 && chances.length === 1) out = out.replace(pattern, (x, n) => x.replace(n, chances[0]))
  if (typeof move.accuracy === 'number') out = out.replace(ACCURACY, String(move.accuracy))
  return out
}

/** The guard test: what a test would fail on after the rule. */
function stale(text, move, pattern) {
  const chances = chancesOf(move)
  if (!chances.length) return undefined
  const said = [...text.matchAll(pattern)].map((x) => +x[1])
  if (!said.length) return chances.every((c) => c === 100) ? undefined : `states no chance, data ${chances}`
  const a = [...said].sort().join(','), b = [...chances].sort().join(',')
  return a === b ? undefined : `says ${said}, data ${chances}`
}

function dexWith(moves) {
  return Dex.mod('champions', { ...modData, Moves: { ...modData.Moves, ...moves } })
}

const inGame = (dex) => dex.moves.all().filter((m) => m.exists && !m.isNonstandard)

for (const [label, pattern] of [['narrow', NARROW], ['broad', BROAD]]) {
  console.log(`\n### ${label}`)
  const dex = dexWith({})
  // 1. Today: does the rule change anything, and does the guard pass?
  for (const m of inGame(dex)) for (const f of ['shortDesc', 'desc']) {
    const t = m[f] || ''
    if (rewrite(t, m, pattern) !== t) console.log('TODAY rewrites', m.id, f)
    const s = stale(t, m, pattern)
    if (s) console.log('TODAY guard fails', m.id, f, s)
  }
  // 2. Every move with a secondary chance gets a new chance (and a new accuracy): what is left stale?
  let tried = 0, fixed = 0
  const left = []
  for (const m of inGame(dex)) {
    const chances = chancesOf(m)
    if (!chances.length) continue
    tried++
    const patched = dexWith({ [m.id]: { inherit: true, secondaries: undefined, secondary: undefined,
      ...(m.secondaries.length === 1 ? { secondary: { ...m.secondaries[0], chance: 37 } } : { secondaries: m.secondaries.map((s) => ({ ...s, chance: 37 })) }),
      ...(typeof m.accuracy === 'number' ? { accuracy: 77 } : {}) } }).moves.get(m.id)
    const problems = []
    for (const f of ['shortDesc', 'desc']) {
      const t = rewrite(patched[f] || '', patched, pattern)
      const s = stale(t, patched, pattern)
      if (s) problems.push(`${f}: ${s}`)
      for (const x of t.matchAll(ACCURACY)) if (+x[1] !== patched.accuracy) problems.push(`${f}: accuracy`)
    }
    if (problems.length) left.push(`${m.id} [${chances}] ${problems.join('; ')}`)
    else fixed++
  }
  console.log(`PATCH every move: ${tried} moves with a chance, ${fixed} fully fixed, ${left.length} left`)
  for (const l of left) console.log('  LEFT', l)
}

// 3. Rock Slide at 20% flinch and 95% accuracy, as a mod override without new text.
const rs = dexWith({ rockslide: { inherit: true, accuracy: 95, secondary: { chance: 20, volatileStatus: 'flinch' } } }).moves.get('rockslide')
console.log('\n### Rock Slide', rs.accuracy, JSON.stringify(rs.secondaries))
for (const f of ['shortDesc', 'desc']) console.log(f, JSON.stringify(rs[f]), '->', JSON.stringify(rewrite(rs[f], rs, BROAD)))
// Thunder at 80% accuracy and 20% paralysis.
const th = dexWith({ thunder: { inherit: true, accuracy: 80, secondary: { chance: 20, status: 'par' } } }).moves.get('thunder')
for (const f of ['shortDesc', 'desc']) console.log('thunder', f, '->', JSON.stringify(rewrite(th[f], th, BROAD)))
