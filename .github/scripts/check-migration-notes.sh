#!/usr/bin/env bash
# Checks that the versions a PR's migrations name are ones Production has already got (ADR 35,
# ADR 50, ADR 51). The upgrade smoke test (.github/workflows/upgrade-smoke.yml) runs it from the
# repository root; tested by scripts/check-migration-notes.test.ts.
#
# Reads from the environment:
#   GH_TOKEN  for `gh`, able to read the PR's files and the repository's Deployments
#   REPO      owner/name
#   PR        the pull request's number
#
# For each migration the PR adds or changes that has an `-- ADR 35` comment, every `vX.Y.Z` in the
# file's comment lines must be no newer than the Release Production runs: the newest of its GitHub
# Deployments records with a `success` status, as check-promotion.sh reads them. A rollback writes a
# record of its own, so after one it is the older Release. Whether a migration needs a comment, and
# that the comment names a version, is apps/api/test/migrations-keep-previous-release.test.ts.
#
# Exit codes: 0 when every named version has reached Production, 1 when one hasn't or GitHub refused
# a call. The message says which.
# No -e: each failing call is checked where it happens, so its reply can be shown.
set -uo pipefail

: "${REPO:?}" "${PR:?}"

fail() {
  echo "::error title=ADR 35 versions::$1"
  exit 1
}

files=$(gh api --paginate "repos/$REPO/pulls/$PR/files?per_page=100" \
  --jq '.[] | select(.status != "removed") | .filename') || fail "GitHub didn't list the PR's files."

# `file version` for each version a noted migration names.
named=
while read -r file; do
  [[ $file == apps/api/drizzle/*.sql ]] || continue
  [[ -r $file ]] || fail "$file isn't in the checkout."
  grep -qE '^[[:space:]]*--.*\bADR 35\b' "$file" || continue
  versions=$(grep -E '^[[:space:]]*--' "$file" | grep -oE '\bv[0-9]+\.[0-9]+\.[0-9]+(-hotfix\.[0-9]+)?' | sort -u)
  for version in $versions; do
    [[ $version != *-hotfix.* ]] ||
      fail "$file names the Hotfix $version. Name the Release from main that stopped using the old shape."
    named+="$file ${version#v}"$'\n'
  done
done <<<"$files"

if [[ -z $named ]]; then
  echo "No migration in this PR names a version in an ADR 35 comment."
  exit 0
fi

production=
records=$(gh api "repos/$REPO/deployments?environment=Production&per_page=100" \
  --jq '.[] | "\(.id) \(.ref)"') || fail "GitHub didn't list Production's Deployments records."
while read -r id ref; do
  [[ -n $id ]] || continue
  ran=$(gh api "repos/$REPO/deployments/$id/statuses?per_page=100" \
    --jq 'any(.[]; .state == "success")') || fail "GitHub didn't give the statuses of Deployments record $id."
  if [[ $ran == true ]]; then
    production=${ref#v}
    break
  fi
done <<<"$records"
[[ -n $production ]] || fail "There is no successful Deployments record on Production, so no version is known to have run there."

# A Hotfix such as 0.4.7-hotfix.1 holds everything in 0.4.7.
base=${production%%-*}
while read -r file version; do
  [[ -n $file ]] || continue
  [[ $(printf '%s\n%s\n' "$version" "$base" | sort -V | tail -n 1) == "$base" ]] ||
    fail "$file names v$version, but Production runs $production. Promote v$version or a later Release first, then re-run this job (ADR 35, ADR 50)."
  echo "$file names v$version, and Production runs $production."
done <<<"$named"
