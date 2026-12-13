#!/usr/bin/env bash
# Tags the commit AFTER with the next patch version and pushes the tag, or finds the version tag it
# already carries. Run by .github/workflows/auto-release.yml for every push to `main` (ADR 43);
# tested by scripts/next-release-tag.test.ts against real repositories.
#
# The next version counts up from the highest `vX.Y.Z` tag, so `v0.4.0` (which only the maintainer
# pushes, by hand) is followed by `v0.4.1`. Pre-release tags such as `v0.4.1-rc.1` are ignored. A
# commit that already carries a version tag, as on a re-run, keeps it: the highest if it has more
# than one. Fails, tagging nothing, when there is no version tag to count up from.
#
# Needs a checkout with every tag (`fetch-depth: 0`). Reads from the environment:
#   AFTER          the commit to release
#   GITHUB_OUTPUT  where `tag=<tag>` is written
#   REMOTE         where the tag is pushed (default `origin`)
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

latest=$(git tag --list 'v*' | release_tags | sort -V | tail -n 1)
if [[ -z "$latest" ]]; then
  echo "::error::No vX.Y.Z tag to count up from."
  exit 1
fi
IFS=. read -r major minor patch <<<"${latest#v}"
next="v$major.$minor.$((patch + 1))"
echo "The highest tag is $latest, so this release is $next."

git -c user.name='github-actions[bot]' \
  -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  tag -a "$next" -m "$next" "$AFTER"
git push "$remote" "refs/tags/$next"
echo "tag=$next" >> "$GITHUB_OUTPUT"
