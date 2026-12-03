// Manual fix 3: pkmn/ps's import only copies mod files it already has, so
// Showdown's new data/mods/championsregmb/abilities.ts is skipped. Add it.
const fs = require('fs');
const path = require('path');
const ps = process.argv[2];
const src = fs.readFileSync(path.join(ps, 'vendor/pokemon-showdown/data/mods/championsregmb/abilities.ts'), 'utf8');
fs.writeFileSync(path.join(ps, 'mods/src/championsregmb/abilities.ts'),
  `import type {ModdedAbilityDataTable} from '@pkmn/sim';\n\n${src.replaceAll(/import\(.*?\)\./g, '')}`);
const idx = path.join(ps, 'mods/src/championsregmb/index.ts');
const text = fs.readFileSync(idx, 'utf8');
if (!text.includes("'./abilities'")) fs.writeFileSync(idx, `export {Abilities} from './abilities';\n${text}`);
console.log(fs.readFileSync(idx, 'utf8'));
