#!/usr/bin/env bash
# Decides whether a Release may be promoted to Production without the maintainer: only a bot Release,
# with nothing but bot Releases between it and Production's (ADR 50, MYVGC-900). "Deploy UAT" runs it
# to decide whether to start "Promote UAT version to PROD", which runs it again from `main` before it
# changes anything. Tested by scripts/check-auto-promotion.test.ts. check-promotion.sh still makes its
# own checks of the Release afterwards.
#
# A Release is bot-made when every commit `main` gained for it is the merge of a Data bump or image
# bump PR, opened by the bumps' GitHub App, holding only the App's commits and changing no risky path.
# Promotion is cumulative, so every commit since Production's Release is checked, not only the tags:
# merges close together can share a Release.
#
# Needs a checkout with every tag (`fetch-depth: 0`). Reads from the environment:
#   GH_TOKEN       for `gh`, able to read the repository's pull requests and Deployments
#   REPO           owner/name
#   VERSION        the Release version UAT just passed, such as 0.4.9, without the `v`
#   MYVGC_URL_UAT  UAT's public address
#
# Writes `eligible=true` or `eligible=false` to GITHUB_OUTPUT, if set, and says why on the run's page.
# Anything that isn't plainly a bot's waits for the maintainer: exit 0 with `eligible=false`.
# Exits 1 only when GitHub refuses a call or git fails.
# No -e: each failing call is checked where it happens, so its reply can be shown.
set -uo pipefail

: "${REPO:?}" "${VERSION:?}"

BOT='myvgc-data-bump[bot]'
BOT_EMAIL='^[0-9]+\+myvgc-data-bump\[bot\]@users\.noreply\.github\.com$'
BRANCHES=(data-bump/showdown image-bump/pokeapi)

# The risky paths of .github/workflows/risky-change-gate.yml, which keeps its own copy so a PR can't
# change what its gate checks. The test fails when the two differ.
is_risky() {
  case "$1" in
    apps/api/drizzle/*) return 0 ;;
    docs/adr/*) return 0 ;;
    apps/api/src/team-reader.ts) return 0 ;;
    packages/core/src/seen-team.ts) return 0 ;;
    apps/api/src/config.ts) return 0 ;;
    apps/web/app/lib/shrink-image.ts) return 0 ;;
    apps/api/test/reading-fixtures/*) return 0 ;;
    apps/api/test/reading.accuracy.ts) return 0 ;;
    apps/api/scripts/accuracy.ts) return 0 ;;
    .github/*) return 0 ;;
  esac
  return 1
}

say() {
  echo "::notice title=$1::$2"
  [[ -z ${GITHUB_STEP_SUMMARY:-} ]] || echo "$2" >>"$GITHUB_STEP_SUMMARY"
}

decide() {
  [[ -z ${GITHUB_OUTPUT:-} ]] || echo "eligible=$1" >>"$GITHUB_OUTPUT"
  exit 0
}

wait_for_maintainer() {
  say "Not promoted by itself" "$VERSION is not promoted by itself: $1"
  decide false
}

fail() {
  echo "::error title=Automatic Promotion not decided::$1"
  exit 1
}

# Whether the first version sorts after the second.
newer() {
  [[ $1 != "$2" && $(printf '%s\n%s\n' "$1" "$2" | sort -V | tail -n 1) == "$1" ]]
}

[[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || wait_for_maintainer "only a Release such as 0.4.9 is, never a Hotfix."

# Production's records, newest first. The newest must be a success: after a failed Promotion, the
# maintainer looks first.
records=$(gh api "repos/$REPO/deployments?environment=Production&per_page=100" \
  --jq '.[] | "\(.id) \(.ref)"') || fail "GitHub didn't list Production's Deployments records."
[[ -n $records ]] || wait_for_maintainer "Production has run no Release yet."

ran() {
  gh api "repos/$REPO/deployments/$1/statuses?per_page=100" --jq 'any(.[]; .state == "success")'
}

read -r id ref <<<"$records"
ok=$(ran "$id") || fail "GitHub didn't give the statuses of Deployments record $id."
[[ $ok == true ]] || wait_for_maintainer "the last Promotion, of ${ref#v}, didn't succeed."
production=${ref#v}

# A newer Release that Production ran and left was rolled back, and this one would bring it again.
while read -r id ref; do
  newer "${ref#v}" "$production" || continue
  ok=$(ran "$id") || fail "GitHub didn't give the statuses of Deployments record $id."
  [[ $ok != true ]] ||
    wait_for_maintainer "Production was rolled back from ${ref#v} to $production, and this Release would bring it back."
done <<<"$records"

newer "$VERSION" "$production" || wait_for_maintainer "Production already runs $production."
[[ ${VERSION%.*} == "${production%.*}" ]] ||
  wait_for_maintainer "Production runs $production, and only the maintainer moves to a new minor or major version."

for tag in "v$production" "v$VERSION"; do
  git rev-parse --quiet --verify "refs/tags/$tag" >/dev/null || fail "There is no tag $tag."
done
git merge-base --is-ancestor "v$production" "v$VERSION" ||
  wait_for_maintainer "it isn't built on $production, which Production runs."

# UAT must have passed this Release and still run it. A newer one's own deploy decides for it.
uat=$(gh api "repos/$REPO/deployments?environment=UAT&per_page=1" --jq '.[0] // empty | "\(.id) \(.ref)"') ||
  fail "GitHub didn't list UAT's Deployments records."
read -r uat_id uat_ref <<<"$uat"
[[ ${uat_ref:-} == "v$VERSION" ]] || wait_for_maintainer "UAT's newest Deployments record isn't for it."
state=$(gh api "repos/$REPO/deployments/$uat_id/statuses?per_page=1" --jq '.[0].state // "none"') ||
  fail "GitHub didn't give the status of UAT's Deployments record $uat_id."
[[ $state == success ]] || wait_for_maintainer "UAT's Deployments record for it is '$state', not success."
# Only a different version stops here. When UAT can't be reached, check-promotion.sh tries again,
# from another runner if need be.
url=${MYVGC_URL_UAT:-}
if [[ -n $url ]]; then
  served=$(curl -sS --max-time 10 -H 'Accept: application/json' "${url%/}/api/health" 2>/dev/null |
    jq -r '.version // empty' 2>/dev/null)
  [[ -z $served || $served == "$VERSION" ]] || wait_for_maintainer "UAT has moved on to $served."
fi

# Every commit `main` gained since Production's Release.
commits=$(git rev-list --first-parent "v$production..v$VERSION") || fail "git didn't list the commits."
for commit in $commits; do
  what="${commit:0:7} ($(git log -1 --format=%s "$commit"))"
  files=$(git -c core.quotePath=false diff --no-renames --name-only "$commit^1" "$commit") ||
    fail "git didn't list $what's files."
  # None of the iOS shell is in the image, so a commit of only its files changes nothing that
  # Production would run (ADR 55).
  if [[ -n $files ]] && ! grep -qvE '^(ios-shell/|\.github/workflows/ios-shell\.yml$)' <<<"$files"; then
    continue
  fi
  git rev-parse --quiet --verify "$commit^2" >/dev/null || wait_for_maintainer "$what isn't a bump's merge."

  # The merged PRs GitHub names for this merge commit: the bot's, from this repository's own branch.
  branches=$(gh api "repos/$REPO/commits/$commit/pulls" --jq ".[] | select(
      .merge_commit_sha == \"$commit\" and .merged_at != null and .user.login == \"$BOT\" and
      .head.repo.full_name == \"$REPO\" and .base.ref == \"main\") | .head.ref") ||
    fail "GitHub didn't list the pull requests of $commit."
  bump=false
  for branch in "${BRANCHES[@]}"; do
    if grep -qxF "$branch" <<<"$branches"; then bump=true; fi
  done
  [[ $bump == true ]] || wait_for_maintainer "$what isn't a bump's merge."

  # A person who pushed to the bump's branch made it theirs.
  emails=$(git log --format='%ae%n%ce' "$commit^1..$commit^2") || fail "git didn't list $what's commits."
  if grep -qvE -e "$BOT_EMAIL" <<<"$emails"; then
    wait_for_maintainer "$what holds a commit the bot didn't make."
  fi

  while IFS= read -r file; do
    if is_risky "$file"; then wait_for_maintainer "$what changes $file, a risky path."; fi
  done <<<"$files"
done

say "Promoted by itself" "Every Release from $production to $VERSION is bot-made, so $VERSION is promoted without the maintainer."
decide true
