#!/usr/bin/env bash
# Tags the commit AFTER with the next patch version and pushes the tag, or finds the version tag it
# already carries. Run by .github/workflows/auto-release.yml for every push to `main` (ADR 43);
# tested by scripts/next-release-tag.test.ts against real repositories.
#
# The next version counts up from the highest `vX.Y.Z` tag, so `v0.4.0` (which only the maintainer
# pushes, by hand) is followed by `v0.4.1`. Pre-release tags such as `v0.4.1-rc.1` are ignored. A
# commit that already carries a version tag, as on a re-run, keeps it: the highest if it has more
# than one. Tags nothing, writing an empty `tag=`, when main has since moved on with a change to
# .github/workflows (see below). Fails, tagging nothing, when there is no version tag to count up
# from. Tags nothing, likewise, when everything that changed since that tag is the iOS shell's, since
# none of it is in the image (ADR 55).
#
# Needs a checkout with every tag (`fetch-depth: 0`). Reads from the environment:
#   AFTER          the commit to release
#   GITHUB_OUTPUT  where `tag=<tag>` is written, or `tag=` when nothing is tagged
#   REMOTE         where `main` is read from and the tag is pushed (default `origin`)
set -euo pipefail

: "${AFTER:?}" "${GITHUB_OUTPUT:?}"
remote=${REMOTE:-origin}

# Version tags only, so pre-releases are left out.
release_tags() { grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' || true; }

existing=$(git tag --points-at "$AFTER" | release_tags | sort -V | tail -n 1)
if [[ -n "$existing" ]]; then
  echo "$AFTER is already tagged $existing."
  echo "tag=$existing" >> "$GITHUB_OUTPUT"
  exit 0
fi

# GitHub refuses a tag pushed with GITHUB_TOKEN when the tagged commit's workflow files differ from
# main's, since the token has no `workflows` permission (MYVGC-912). That happens when a later merge
# changes .github/workflows while this run waits for CI. The later merge's run releases a commit
# that includes this one, so this run tags nothing and says so, as when GitHub cancels a waiting
# release job.
git fetch --quiet "$remote" main
main=$(git rev-parse FETCH_HEAD)
after=$(git rev-parse "$AFTER^{commit}")
if [[ $main != "$after" ]] && git merge-base --is-ancestor "$after" "$main" &&
  ! git diff --quiet "$after" "$main" -- .github/workflows; then
  echo "::notice title=Release skipped::main has moved on to ${main:0:7}, which changes .github/workflows, so GitHub won't let this run tag $AFTER. The run for ${main:0:7} releases both."
  echo "tag=" >> "$GITHUB_OUTPUT"
  exit 0
fi

latest=$(git tag --list 'v*' | release_tags | sort -V | tail -n 1)
if [[ -z "$latest" ]]; then
  echo "::error::No vX.Y.Z tag to count up from."
  exit 1
fi
# The iOS shell is built on a Mac and never goes into the image, so a Release of only its changes
# would be the last one again (ADR 55). Everything since the last Release is compared, not only this
# push, since merges close together share a run.
changed=$(git -c core.quotePath=false diff --no-renames --name-only "$latest" "$after")
if [[ -n $changed ]] && ! grep -qvE '^(ios-shell/|\.github/workflows/ios-shell\.yml$)' <<<"$changed"; then
  echo "::notice title=Release skipped::Only the iOS shell has changed since $latest, and none of it is in the image."
  echo "tag=" >> "$GITHUB_OUTPUT"
  exit 0
fi

IFS=. read -r major minor patch <<<"${latest#v}"
next="v$major.$minor.$((patch + 1))"
echo "The highest tag is $latest, so this release is $next."

git -c user.name='github-actions[bot]' \
  -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  tag -a "$next" -m "$next" "$AFTER"
git push "$remote" "refs/tags/$next"
echo "tag=$next" >> "$GITHUB_OUTPUT"
