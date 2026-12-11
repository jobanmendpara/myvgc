#!/usr/bin/env bash
# Opens or updates the one Data bump pull request (DEV-481, ADR 41), and queues auto-merge on it.
# Run by .github/workflows/data-bump.yml in a checkout whose `origin` the token can push to; tested
# by scripts/open-data-bump-pr.test.ts with a stub `gh`.
#
# Only the data and the list of Champions mods count as new: a Showdown commit that leaves them
# alone isn't worth a release (nor are the commits' own dates, `commit-dates.json`).
#   - No open PR: when they differ from `main`'s, push the bump's branch, one commit on `main`, and
#     open a PR.
#   - An open PR: when they differ from its branch's, add a commit there and retitle the PR. Never a
#     rebuild: GitHub refuses an App without the `workflows` permission when a push moves a branch
#     past a change to a workflow on `main`.
#   - An open PR with nothing left to bring, since they are the same as `main`'s again, is closed.
#     So is one whose branch the data on `main` has moved under, and a new one replaces it.
#   - An open PR a person has pushed to is left alone: it is theirs until it merges or closes.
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

# Closes the open PR, saying why, and deletes its branch.
close_pr() {
  gh pr close "$pr" --repo "$REPO" --comment "$1"
  git push --quiet origin --delete "$BRANCH"
  echo "Closed #$pr: $1"
  pr=
}

# Whether the files differ between two states of the data, given as `git diff` arguments.
# --quiet exits 1 when they differ, and above 1 on an error.
differs() {
  local status=0
  git -C "${work:-.}" diff --quiet "$@" || status=$?
  if ((status > 1)); then exit "$status"; fi
  ((status == 1))
}

# Puts the extracted data into the worktree, on top of a commit.
place_on() {
  git -C "$work" checkout --quiet --force --detach "$1"
  cp "$BUMP"/data/*.json "$BUMP/data/LICENSE" "$work/$DATA/"
  git -C "$work" add -- "$DATA"
}

# Whether what `place_on` put there is new data.
brings_new_data() {
  differs --cached HEAD -- "$DATA" ":(exclude)$DATA/commits.json" \
    ":(exclude)$DATA/commit-dates.json" ":(exclude)$DATA/LICENSE"
}

# Only this repository's own PR: a fork can use the same branch name, and must never be merged.
prs=$(gh pr list --repo "$REPO" --head "$BRANCH" --base main --state open \
  --json number,isCrossRepository)
pr=$(jq -r '[.[] | select(.isCrossRepository | not)][0].number // empty' <<<"$prs")

git fetch --quiet --prune origin
if [[ -n $pr ]]; then
  authors=$(git log --format=%ce "origin/main..origin/$BRANCH")
  if grep -qvxF -e "$email" -e '' <<<"$authors"; then
    echo "::notice title=Data bump PR left alone::A person has pushed to #$pr, so it isn't updated until it merges or closes."
    exit 0
  fi
fi

# A worktree of its own, so this script's checkout never changes under it.
work=$(mktemp -d)
trap 'git worktree remove --force "$work" >/dev/null 2>&1 || true' EXIT
git worktree add --quiet --detach "$work" origin/main

place_on origin/main
if ! brings_new_data; then
  if [[ -n $pr ]]; then
    close_pr "Showdown's data is the same as on main again, so there is nothing to bump."
  else
    echo "Nothing new: the data is the same as on main."
  fi
  exit 0
fi

if [[ -n $pr ]] && differs "origin/$BRANCH...origin/main" -- "$DATA"; then
  close_pr "The data on main has changed since this branch was made, so a new PR replaces it."
fi

if [[ -n $pr ]]; then
  place_on "origin/$BRANCH"
  if brings_new_data; then
    git -C "$work" commit --quiet -m "$title"
    git -C "$work" push --quiet origin "HEAD:refs/heads/$BRANCH"
    gh pr edit "$pr" --repo "$REPO" --title "$title" --body-file "$BUMP/body.md"
    echo "Updated https://github.com/$REPO/pull/$pr"
  else
    echo "Nothing new: the data is the same as on #$pr."
  fi
else
  git -C "$work" commit --quiet -m "$title"
  # A branch a closed PR left behind is deleted rather than forced, for the reason above.
  if git rev-parse --quiet --verify "refs/remotes/origin/$BRANCH" >/dev/null; then
    git push --quiet origin --delete "$BRANCH"
  fi
  git -C "$work" push --quiet origin "HEAD:refs/heads/$BRANCH"
  url=$(gh pr create --repo "$REPO" --base main --head "$BRANCH" \
    --title "$title" --body-file "$BUMP/body.md")
  pr=${url##*/}
  echo "Opened $url"
fi
queue "$pr"
