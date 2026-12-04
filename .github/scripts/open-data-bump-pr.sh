#!/usr/bin/env bash
# Opens or updates the one Data bump pull request (DEV-481, ADR 41), and queues auto-merge on it.
# Run by .github/workflows/data-bump.yml in a checkout whose `origin` the token can push to; tested
# by scripts/open-data-bump-pr.test.ts with a stub `gh`.
#
# The bump's branch is always one commit on `main` as it is now:
#   - No open PR: when the extracted data differs from `main`'s, push the branch and open one.
#     Only the data and the list of Champions mods count: a new Showdown commit that leaves them
#     alone isn't worth a release.
#   - An open PR: when the data differs from the branch's, rebuild the branch and retitle the PR.
#   - An open PR a person has pushed to: leave it alone. It is theirs until it merges or closes.
#
# Auto-merge is queued with the App's token, so the push to `main` it makes starts Auto-release; one
# queued with GITHUB_TOKEN would start nothing. A draft PR is never queued, which holds a bump back.
#
# Reads from the environment:
#   GH_TOKEN  the Data bump App's installation token (contents and pull requests: write)
#   REPO      owner/name
#   APP_SLUG  the App's slug, which names the commits' author
#   BUMP      a folder holding `data/` (the new data/showdown), `title.txt` and `body.md`
set -euo pipefail

: "${REPO:?}" "${APP_SLUG:?}" "${BUMP:?}"

BRANCH=data-bump/showdown
DATA=packages/core/data/showdown
title=$(<"$BUMP/title.txt")

bot="${APP_SLUG}[bot]"
bot_id=$(gh api "/users/$bot" --jq .id)
email="$bot_id+$bot@users.noreply.github.com"
export GIT_AUTHOR_NAME=$bot GIT_COMMITTER_NAME=$bot
export GIT_AUTHOR_EMAIL=$email GIT_COMMITTER_EMAIL=$email

# Queues auto-merge on a PR, unless it already is or the PR is a draft. Run on every visit, so a
# failure to queue it is made good by the next run.
queue() {
  local state
  state=$(gh pr view "$1" --repo "$REPO" --json isDraft,autoMergeRequest)
  if jq -e '.isDraft or .autoMergeRequest != null' <<<"$state" >/dev/null; then return; fi
  gh pr merge "$1" --repo "$REPO" --auto --merge
}

# Only this repository's own PR: a fork can use the same branch name, and must never be merged.
prs=$(gh pr list --repo "$REPO" --head "$BRANCH" --base main --state open \
  --json number,isCrossRepository)
pr=$(jq -r '[.[] | select(.isCrossRepository | not)][0].number // empty' <<<"$prs")

git fetch --quiet origin main
base=origin/main
if [[ -n $pr ]]; then
  git fetch --quiet origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH"
  base=origin/$BRANCH
  authors=$(git log --format=%ce "origin/main..$base")
  if grep -qvxF -e "$email" -e '' <<<"$authors"; then
    echo "::notice title=Data bump PR left alone::A person has pushed to #$pr, so it isn't updated until it merges or closes."
    exit 0
  fi
fi

# A worktree of its own, so this script's checkout never changes under it.
work=$(mktemp -d)
trap 'git worktree remove --force "$work" >/dev/null 2>&1 || true' EXIT
git worktree add --quiet --detach "$work" origin/main
cp "$BUMP"/data/*.json "$BUMP/data/LICENSE" "$work/$DATA/"
git -C "$work" add -- "$DATA"

# --quiet exits 1 when they differ, and above 1 on an error.
status=0
git -C "$work" diff --cached --quiet "$base" -- \
  "$DATA" ":(exclude)$DATA/commits.json" ":(exclude)$DATA/LICENSE" || status=$?
if ((status > 1)); then exit "$status"; fi

if ((status == 0)); then
  echo "Nothing new: the data is the same as on ${base#origin/}."
  if [[ -n $pr ]]; then queue "$pr"; fi
  exit 0
fi

git -C "$work" commit --quiet -m "$title"
if [[ -n $pr ]]; then
  # Refused if anything reached the branch since it was fetched.
  git -C "$work" push --quiet --force-with-lease="$BRANCH:$(git rev-parse "$base")" \
    origin "HEAD:refs/heads/$BRANCH"
  gh pr edit "$pr" --repo "$REPO" --title "$title" --body-file "$BUMP/body.md"
  echo "Updated https://github.com/$REPO/pull/$pr"
else
  # Forced, to replace a branch a closed PR left behind.
  git -C "$work" push --quiet --force origin "HEAD:refs/heads/$BRANCH"
  url=$(gh pr create --repo "$REPO" --base main --head "$BRANCH" \
    --title "$title" --body-file "$BUMP/body.md")
  pr=${url##*/}
  echo "Opened $url"
fi
queue "$pr"
