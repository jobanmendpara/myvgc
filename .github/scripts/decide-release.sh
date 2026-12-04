#!/usr/bin/env bash
# Says whether a push to `main` releases by itself: a Data bump, which changes a Showdown commit in
# data/showdown/commits.json and with it the Data version (ADR 41), or a Balance-corrections change
# (ADR 34), or an image bump, which changes a committed Sprite or Item icon (ADR 42). Run by
# .github/workflows/auto-release.yml; tested by scripts/decide-release.test.ts.
#
# Reads BEFORE and AFTER, the commits either side of the push, and writes `release=true` or
# `release=false` to GITHUB_OUTPUT. Fails rather than releasing when it can't read either commit.
set -euo pipefail

: "${BEFORE:?}" "${AFTER:?}" "${GITHUB_OUTPUT:?}"

release=false

# Releases, saying what it is, when the push changed a file.
release_if_changed() {
  local what=$1 file=$2 status=0
  # --quiet exits 1 when the file changed, and above 1 on an error.
  git diff --quiet "$BEFORE" "$AFTER" -- "$file" || status=$?
  if ((status > 1)); then exit "$status"; fi
  if ((status == 1)); then
    echo "$what: $file changed."
    release=true
  fi
}

release_if_changed 'Data bump' packages/core/data/showdown/commits.json
release_if_changed 'Balance-corrections change' packages/core/src/balance-corrections.ts
release_if_changed 'Image bump' apps/web/public/sprites
release_if_changed 'Image bump' apps/web/public/item-icons

if ! $release; then
  echo "Not a Data bump, a Balance-corrections change or an image bump, so no release."
fi
echo "release=$release" >> "$GITHUB_OUTPUT"
