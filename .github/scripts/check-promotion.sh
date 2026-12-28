#!/usr/bin/env bash
# Decides whether a Release may be promoted to Production, before anything is changed (ADR 49,
# ADR 50). The "Promote UAT version to PROD" workflow (.github/workflows/promote.yml) runs it first; tested by
# scripts/check-promotion.test.ts.
#
# Reads from the environment:
#   GH_TOKEN       for `gh`, able to read the repository's tags, comparisons and Deployments
#   REPO           owner/name
#   VERSION        the Release version to promote, such as 0.4.9, or a Hotfix version, such as
#                  0.4.7-hotfix.1, without the `v`
#   MYVGC_URL_UAT  UAT's public address
#   BACKUP_TAKEN   `true` when the maintainer has taken a fresh backup of Production's database
#
# What Production has run comes from its GitHub Deployments records: a record with a `success`
# status, even one GitHub has since marked inactive, is a Release that ran there. The newest is the
# Release Production runs now, and the newest other one is the previous Production Release.
#
# The checks, in order:
#   1. VERSION is a Release version (X.Y.Z) or a Hotfix version (X.Y.Z-hotfix.N) whose tag
#      `v$VERSION` exists. Every other pre-release is refused.
#   2. If VERSION is the previous Production Release, this is a rollback: it already ran on
#      Production, so the UAT checks are skipped (ADR 50) and so is the rest.
#   3. Otherwise VERSION must not be older than the Release Production runs: going back further than
#      the previous Production Release is a manual step that relies on a backup (ADR 50). A Hotfix
#      must also be built on the Release Production runs (ADR 50): its number names the Release it
#      was cut from, so one cut from an older Release would take Production back.
#   4. UAT's `/api/health` answers `ok` with exactly VERSION (ADR 49).
#   5. UAT's newest Deployments record is VERSION's tag, and its newest status is `success`. This is
#      the result the smoke test on UAT gates (ADR 50, MYVGC-899).
#   6. If the Releases between Production's and VERSION change a migration (`apps/api/drizzle/`),
#      or change more files than GitHub lists (300), BACKUP_TAKEN must be `true` (ADR 50). The first Promotion, with nothing on Production to
#      back up, skips this.
#
# On success it writes `rollback` (`true` or `false`) and `production` (the Release Production
# runs now, empty before the first Promotion) to GITHUB_OUTPUT, if set. When no try ever connected to
# UAT, it writes `never_connected=true` there before failing, so the workflow can try once more from
# another runner (MYVGC-872).
#
# Exit codes: 0 when VERSION may be promoted, 1 when it may not or GitHub refused a call. The
# message says which.
#
# HEALTH_TRIES (default 3) and HEALTH_INTERVAL (default 5) set how often UAT's /api/health is asked
# before it counts as not answering.
# No -e: each failing call is checked where it happens, so its reply can be shown.
set -uo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/runner-ip.sh"

: "${REPO:?}" "${VERSION:?}"

refuse() {
  echo "::error title=Promotion refused::$1"
  exit 1
}

[[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+(-hotfix\.[0-9]+)?$ ]] ||
  refuse "'$VERSION' is not a Release version such as 0.4.9 or a Hotfix version such as 0.4.7-hotfix.1."
hotfix=${BASH_REMATCH[1]}
tag="v$VERSION"
gh api "repos/$REPO/git/ref/tags/$tag" --silent || refuse "There is no tag $tag, so $VERSION isn't a Release."

# The versions Production has run, newest first, each once.
production=
previous=
records=$(gh api "repos/$REPO/deployments?environment=Production&per_page=100" \
  --jq '.[] | "\(.id) \(.ref)"') || refuse "GitHub didn't list Production's Deployments records."
while read -r id ref; do
  [[ -n $id ]] || continue
  ran=$(gh api "repos/$REPO/deployments/$id/statuses?per_page=100" \
    --jq 'any(.[]; .state == "success")') || refuse "GitHub didn't give the statuses of Deployments record $id."
  [[ $ran == true ]] || continue
  version=${ref#v}
  if [[ -z $production ]]; then
    production=$version
  elif [[ $version != "$production" ]]; then
    previous=$version
    break
  fi
done <<<"$records"

output() {
  [[ -z ${GITHUB_OUTPUT:-} ]] || printf 'rollback=%s\nproduction=%s\n' "$1" "$production" >>"$GITHUB_OUTPUT"
}

if [[ -n $previous && $VERSION == "$previous" ]]; then
  echo "$VERSION is the previous Production Release, so this is a rollback from $production: it already ran on Production, so UAT isn't checked."
  output true
  exit 0
fi

if [[ -n $production && $VERSION != "$production" ]]; then
  status=$(gh api "repos/$REPO/compare/v$production...$tag" --jq .status) ||
    refuse "GitHub didn't compare v$production with $tag."
  [[ -z $hotfix || $status == ahead || $status == identical ]] ||
    refuse "The Hotfix $VERSION isn't built on $production, which Production runs, so promoting it would take Production back. Cut the Hotfix from v$production (ADR 50)."
  [[ $status != behind ]] ||
    refuse "$VERSION is older than $production, which Production runs, and isn't the previous Production Release (${previous:-none yet}). Going back further is a manual step that relies on a backup (ADR 50)."
fi

[[ -n ${MYVGC_URL_UAT:-} ]] || refuse "The variable MYVGC_URL_UAT (UAT's public address) is not set, so UAT can't be checked."
url="${MYVGC_URL_UAT%/}/api/health"
tries=${HEALTH_TRIES:-3}
connected=false
for ((try = 1; ; try++)); do
  out=$(curl -sS --max-time 10 -w '%{http_code}' -H 'Accept: application/json' "$url" 2>&1)
  code=${out: -3}
  body=${out%???}
  served=$(jq -r '.version // empty' <<<"$body" 2>/dev/null)
  note=$(never_connected_note "$out")
  [[ -n $note ]] || connected=true
  if [[ $code == 200 && $(jq -r '.status' <<<"$body" 2>/dev/null) == ok ]]; then
    [[ $served == "$VERSION" ]] ||
      refuse "UAT serves ${served:-no version}, not $VERSION. \"Promote UAT version to PROD\" takes only the Release UAT runs now (ADR 50)."
    echo "UAT serves $VERSION and answers ok."
    break
  fi
  if ((try >= tries)); then
    [[ $connected == true || -z ${GITHUB_OUTPUT:-} ]] || echo "never_connected=true" >>"$GITHUB_OUTPUT"
    refuse "UAT didn't answer ok at $url: $out$note"
  fi
  echo "UAT didn't answer ok (try $try of $tries): $out$note"
  sleep "${HEALTH_INTERVAL:-5}"
done

uat=$(gh api "repos/$REPO/deployments?environment=UAT&per_page=1" --jq '.[0] // empty | "\(.id) \(.ref)"') ||
  refuse "GitHub didn't list UAT's Deployments records."
read -r uat_id uat_ref <<<"$uat"
[[ -n ${uat_id:-} ]] || refuse "UAT has no Deployments record, so nothing shows that $VERSION passed there."
[[ $uat_ref == "$tag" ]] ||
  refuse "UAT's newest Deployments record is for ${uat_ref#v}, not $VERSION."
state=$(gh api "repos/$REPO/deployments/$uat_id/statuses?per_page=1" --jq '.[0].state // "none"') ||
  refuse "GitHub didn't give the status of UAT's Deployments record $uat_id."
[[ $state == success ]] || refuse "UAT's Deployments record for $VERSION is '$state', not success."
echo "UAT's Deployments record for $VERSION is a success."

if [[ -z $production ]]; then
  echo "Production has run no Release yet, so this is its first Promotion."
elif [[ $VERSION == "$production" ]]; then
  echo "Production already runs $VERSION; it is deployed again."
else
  # GitHub lists at most 300 changed files in a comparison, so a longer list counts as changing a
  # migration: one may be among those left out.
  migrations=$(gh api "repos/$REPO/compare/v$production...$tag" --jq '
    if (.files | length) >= 300 then "(more than 300 files changed, so not all are listed)"
    else .files[].filename | select(startswith("apps/api/drizzle/")) end') ||
    refuse "GitHub didn't list the files changed between v$production and $tag."
  if [[ -n $migrations ]]; then
    echo "The Releases from $production to $VERSION change migrations:"
    echo "$migrations"
    [[ ${BACKUP_TAKEN:-} == true ]] ||
      refuse "The Releases from $production to $VERSION change a migration, so take a fresh backup of Production's database first, then run \"Promote UAT version to PROD\" again with \"backup taken\" ticked (ADR 50)."
    echo "A fresh backup of Production's database was taken, the run says."
  fi
fi
output false
