#!/usr/bin/env bash
# Throwaway proof for DEV-468, option 3: build @pkmn/dex and @pkmn/mods from pkmn/ps against
# Showdown's current master, then point packages/core at them. Run on 2026-12-03 with Node 24.22.3
# on macOS; see ../dev-468-build-from-showdown.md for what happened at each step.
# Usage: option-3-build-pkmn.sh <empty work dir> <path to a myvgc checkout>
set -euo pipefail
work=$1
myvgc=$2
here=$(cd "$(dirname "$0")" && pwd)

git clone -q https://github.com/pkmn/ps.git "$work/ps"
cd "$work/ps"
git submodule update --init          # ~17 s: Showdown and its client at pkmn/ps's last import
npm install --no-audit --no-fund     # ~2 min: every subpackage, and builds @pkmn/sim
node import                          # ~5 s: pulls both submodules to master, regenerates data
# (To pin a Showdown commit instead of master: check it out in vendor/pokemon-showdown and run
# `node import --debug`, which skips the submodule pull.)

(cd dex/types && npm run build)
(cd dex && npm run build)            # ~9 s
(cd sim && npm run build)            # ~19 s

# Manual fix 1: @pkmn/mods compiles its types against the *published* @pkmn/sim 0.11.0, which
# lacks the new Champions battle hooks. Use the sim just built instead.
mv mods/node_modules/@pkmn/sim "$work/sim-npm"
ln -s ../../../sim mods/node_modules/@pkmn/sim

# Manual fix 2: the import strips `import('...')` type references but its hard-coded MOD_IMPORTS
# list doesn't add `Move` (champions/scripts.ts) or `TeamValidator` (champions/rulesets.ts).
sed -i '' '1s/ModdedBattleScriptsData, Pokemon}/ModdedBattleScriptsData, Move, Pokemon}/' \
  mods/src/champions/scripts.ts
sed -i '' "s/as typeof TeamValidator;/as typeof import('@pkmn\/sim').TeamValidator;/" \
  mods/src/champions/rulesets.ts

# Manual fix 3: the import copies only mod files @pkmn already has, so Showdown's new
# data/mods/championsregmb/abilities.ts (2026-12-03, #12525) is silently left out.
node "$here/add-regmb-abilities.cjs" "$work/ps"

(cd mods && npm run build)           # ~32 s
(cd dex && npx jest)                 # 23/23 pass
(cd mods && npx jest || true)        # 31/32: Champions National Dex's "Z-Move Clause" is unknown

mkdir -p "$work/tarballs"
(cd dex && npm pack --pack-destination "$work/tarballs")
(cd mods && npm pack --pack-destination "$work/tarballs")

cd "$myvgc"
printf '\noverrides:\n  "@pkmn/dex": "file:%s"\n  "@pkmn/mods": "file:%s"\n' \
  "$work/tarballs/pkmn-dex-0.11.0.tgz" "$work/tarballs/pkmn-mods-0.11.0.tgz" >> pnpm-workspace.yaml
pnpm install --no-frozen-lockfile
pnpm --filter @myvgc/core typecheck  # passes
pnpm --filter @myvgc/core test || true  # 11 of 685 fail, every one a real M-D data change
git checkout -- pnpm-workspace.yaml pnpm-lock.yaml
