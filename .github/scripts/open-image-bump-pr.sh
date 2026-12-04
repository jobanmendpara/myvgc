#!/usr/bin/env bash
# Opens the one image bump pull request (DEV-483, ADR 42), and queues auto-merge on it. Run by
# .github/workflows/image-bump.yml in a checkout whose `origin` the token can push to; tested by
# scripts/open-image-bump-pr.test.ts with a stub `gh`.
#
# One at a time: while a PR from the bump's branch is open, a run only makes sure its auto-merge is
# queued. The next run, after it merges, brings whatever is still missing. With no PR, the files the
# bump produced go on top of `main` as one commit on the bump's branch, and a PR is opened.
#
# Auto-merge is queued with the App's token, so the push to `main` it makes starts Auto-release,
# which releases when a Sprite or Item icon changed; one queued with GITHUB_TOKEN would start
# nothing. A draft PR is never queued, which holds a bump back.
#
# Reads from the environment:
#   GH_TOKEN  the App's installation token (contents and pull requests: write)
#   REPO      owner/name
#   APP_SLUG  the App's slug, which names the commit's author
#   BUMP      a folder holding `files/` (the changed files, by path from the repository's root),
#             `title.txt` and `body.md`
set -euo pipefail

: "${REPO:?}" "${APP_SLUG:?}" "${BUMP:?}"

BRANCH=image-bump/pokeapi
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
if [[ -n $pr ]]; then
  echo "#$pr is still open, so there is no new image bump until it merges or closes."
  queue "$pr"
  exit 0
fi

git fetch --quiet --prune origin

# A worktree of its own, so this script's checkout never changes under it.
work=$(mktemp -d)
trap 'git worktree remove --force "$work" >/dev/null 2>&1 || true' EXIT
git worktree add --quiet --detach "$work" origin/main

cp -R "$BUMP/files/." "$work/"
git -C "$work" add --all
# --quiet exits 1 when something is staged, and above 1 on an error.
status=0
git -C "$work" diff --cached --quiet || status=$?
if ((status > 1)); then exit "$status"; fi
if ((status == 0)); then
  echo "Nothing new: main has these pictures already."
  exit 0
fi

git -C "$work" commit --quiet -m "$title"
# A branch a closed PR left behind is deleted rather than forced: GitHub refuses an App without
# the `workflows` permission when a push moves a branch past a change to a workflow on `main`.
if git rev-parse --quiet --verify "refs/remotes/origin/$BRANCH" >/dev/null; then
  git push --quiet origin --delete "$BRANCH"
fi
git -C "$work" push --quiet origin "HEAD:refs/heads/$BRANCH"
url=$(gh pr create --repo "$REPO" --base main --head "$BRANCH" \
  --title "$title" --body-file "$BUMP/body.md")
echo "Opened $url"
queue "${url##*/}"
