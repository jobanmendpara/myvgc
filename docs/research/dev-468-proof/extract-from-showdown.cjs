// Option 2 probe: read Showdown's own built Dex (dist/sim/dex.js) and extract the fields
// packages/core reads, per Champions mod, into one JSON file. Usage: node extract.cjs <showdown> <out>
const path = require('path');
const fs = require('fs');
const t0 = Date.now();
const { Dex } = require(path.join(process.argv[2], 'dist/sim/dex.js'));
const out = {};
for (const mod of ['champions', 'championsregmb']) {
  const dex = Dex.mod(mod);
  const inGame = (e) => e.exists && !e.isNonstandard;
  const text = dex.loadTextData();
  const td = (table, id) => ({ desc: text[table][id]?.desc, shortDesc: text[table][id]?.shortDesc });
  const species = dex.species.all().filter(inGame).map((s) => ({
    id: s.id, name: s.name, baseSpecies: s.baseSpecies, otherFormes: s.otherFormes, battleOnly: s.battleOnly,
    changesFrom: s.changesFrom, abilities: s.abilities, baseStats: s.baseStats, types: s.types,
    weightkg: s.weightkg, requiredItem: s.requiredItem,
  }));
  const moves = dex.moves.all().filter(inGame).map((m) => ({
    id: m.id, name: m.name, type: m.type, category: m.category, basePower: m.basePower, accuracy: m.accuracy,
    pp: m.pp, noPPBoosts: m.noPPBoosts, priority: m.priority, target: m.target, contact: !!m.flags.contact,
    secondary: m.secondary, secondaries: m.secondaries, ...td('Moves', m.id),
  }));
  const items = dex.items.all().filter(inGame).map((i) => ({ id: i.id, name: i.name, megaStone: i.megaStone, ...td('Items', i.id) }));
  const abilities = dex.abilities.all().filter(inGame).map((a) => ({ id: a.id, name: a.name, ...td('Abilities', a.id) }));
  const learnsets = {};
  for (const s of species) {
    const ls = dex.species.getLearnsetData(s.id);
    if (ls && ls.learnset) learnsets[s.id] = Object.keys(ls.learnset);
  }
  out[mod] = { species, moves, items, abilities, learnsets };
  console.log(mod, 'species', species.length, 'moves', moves.length, 'items', items.length,
    'abilities', abilities.length, 'learnsets', Object.keys(learnsets).length);
}
out.aliases = require(path.join(process.argv[2], 'dist/data/aliases.js')).Aliases;
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log('bytes', fs.statSync(process.argv[3]).size, 'ms', Date.now() - t0);
const sp = Dex.mod('champions').abilities.get('specialorder');
console.log('specialorder in champions:', sp.exists, sp.isNonstandard, '| shortDesc:', sp.shortDesc);
