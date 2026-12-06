#!/usr/bin/env bash
# Builds one replicate's repository: build-snapshot.sh <t1|t2> <A|B|C> <dir>
# A fresh one-commit repo of this checkout's HEAD, without evals/, with the task's base applied and
# the condition's text. Its history holds only that commit, so removed text can't be recovered.
set -euo pipefail
task=$1 cond=$2 dir=$3
here=$(cd "$(dirname "$0")" && pwd)
repo=$(git -C "$here" rev-parse --show-toplevel)

rm -rf "$dir"
git clone -q --no-hardlinks "$repo" "$dir"
rm -rf "$dir/.git" "$dir/evals"
[[ $task == t2 ]] && python3 "$here/tasks/t2/make-base.py" "$dir" >/dev/null

case $cond in
  A) ;;
  B | C)
    cp "$here/conditions/$cond.CLAUDE.md" "$dir/CLAUDE.md"
    rm -rf "$dir/.claude/skills" "$dir/skills-lock.json" "$dir/.scratch" \
      "$dir/docs/wiki" "$dir/docs/research" "$dir/docs/roadmap.md" "$dir/docs/risks.md"
    [[ $cond == C ]] && rm -rf "$dir/CONTEXT.md" "$dir/docs"
    ;;
  *) echo "unknown condition $cond" >&2 && exit 64 ;;
esac

cd "$dir"
export PATH=/opt/node24/bin:$PATH
pnpm install --frozen-lockfile --offline >/dev/null 2>&1
[[ $task == t2 ]] && pnpm exec prettier --write --log-level warn \
  apps/api/test/rounds.test.ts packages/core/test/round.test.ts apps/web/app/pages/tournaments
git init -q -b main
git add -A
git -c user.name=MyVGC -c user.email=dev@myvgc.invalid commit -qm 'MyVGC'
git checkout -q -b work
