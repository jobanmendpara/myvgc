#!/usr/bin/env bash
# Writes the GitHub release for an automatic release (MYVGC-627): what kind of release it is and
# what changed. Run by .github/workflows/release-notes.yml; tested by scripts/release-notes.test.ts
# with a stub `gh`.
#
# Only a tag Auto-release made gets one, told apart by its tagger: a commit whose version tags the
# maintainer pushed is a manual release, even when Auto-release reused the tag. A run by hand (TAG)
# takes any tag. A tag that already has a GitHub release keeps it, so notes are never replaced.
#
# The changes are those since the previous GitHub release, so a tag that never got one (its release
# job was cancelled, or writing its notes failed) is covered by the next. Until a release written
# here exists, they are those since the previous tag, rather than since the last manual release, so
# the first ones don't carry on from a missed one.
#
# The GitHub release isn't marked "Latest": `latest` means what Production runs (ADR 50).
#
# Needs a checkout with every tag (`fetch-depth: 0`). Reads from the environment:
#   GH_TOKEN  for `gh`, with `contents: write`
#   REPO      owner/name
#   SHA       the commit released, whose highest version tag is the release
#   TAG       the release's tag, in place of SHA (a run by hand)
#
# Exits 1 when GitHub refuses a call, or there is no earlier release to compare with.
set -euo pipefail

: "${REPO:?}"

CORRECTIONS=packages/core/src/balance-corrections.ts
COMMITS=packages/core/data/showdown/commits.json
PICTURES=(apps/web/public/sprites apps/web/public/item-icons)

# Version tags only, so pre-releases are left out.
release_tags() { grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' || true; }

tag=${TAG:-}
if [[ -z $tag ]]; then
  : "${SHA:?}"
  # As tagged by next-release-tag.sh. A lightweight tag has no tagger.
  tag=$(git tag --points-at "$SHA" --format='%(refname:short) %(taggername)' |
    awk '$2 == "github-actions[bot]" { print $1 }' | release_tags | sort -V | tail -n 1)
  if [[ -z $tag ]]; then
    echo "::notice title=No release notes::Auto-release made no release tag on $SHA."
    exit 0
  fi
fi

# One `tag<TAB>author` per published release.
releases=$(gh api --paginate "repos/$REPO/releases?per_page=100" \
  --jq '.[] | select(.draft | not) | [.tag_name, .author.login] | @tsv')

if cut -f1 <<<"$releases" | grep -qxF "$tag"; then
  echo "$tag already has a GitHub release, so it is left as it is."
  exit 0
fi

# The highest of the version tags on stdin that comes before $tag.
highest_before() { { release_tags; echo "$tag"; } | sort -Vu | awk -v tag="$tag" '$0 == tag { print last; exit } { last = $0 }'; }

last_automatic=$(awk -F'\t' '$2 == "github-actions[bot]" { print $1 }' <<<"$releases" | highest_before)
if [[ -n $last_automatic ]]; then
  previous=$(cut -f1 <<<"$releases" | highest_before)
else
  previous=$(git tag --list 'v*' | highest_before)
fi
if [[ -z $previous ]]; then
  echo "::error::No release before $tag to compare it with."
  exit 1
fi

# One `- title (#12)` line for each commit on main's first-parent line since the previous release,
# newest first, optionally only those that changed a path. A commit that isn't a pull request's
# merge is named by its hash, which GitHub links. An @name in a title would mention that account,
# so it is shown as code.
changes() {
  local commit subject title ref
  for commit in $(git rev-list --first-parent "$previous..$tag" -- "$@"); do
    subject=$(git log -1 --format=%s "$commit")
    title=$subject
    ref=" ($commit)"
    if [[ $subject =~ ^Merge\ pull\ request\ \#([0-9]+) ]]; then
      ref=" (#${BASH_REMATCH[1]})"
      title=$(git log -1 --format=%b "$commit" | awk 'NF { print; exit }')
      title=${title:-$subject}
    elif [[ $subject =~ \(\#[0-9]+\)$ ]]; then
      ref=
    fi
    printf -- '- %s%s\n' "$title" "$ref" |
      sed -E 's#(^|[^`[:alnum:]])(@[[:alnum:]_./-]*[[:alnum:]_])#\1`\2`#g'
  done
}

changed() { ! git diff --quiet "$previous" "$tag" -- "$@"; }

# The Showdown commits a Data bump moved, one line for each mod.
data_bump() {
  jq -rn --argjson before "$(git show "$previous:$COMMITS")" \
    --argjson after "$(git show "$tag:$COMMITS")" '
    $after | to_entries[] | .key as $mod | .value as $new | $before[$mod] as $old
    | select($old != $new)
    | if $old == null then "- `\($mod)`: new, at `\($new[:8])`"
      else "- `\($mod)`: [`\($old[:8])` → `\($new[:8])`](https://github.com/smogon/pokemon-showdown/compare/\($old)...\($new))"
      end'
}

notes=$(mktemp)
trap 'rm -f "$notes"' EXIT
{
  echo "Released automatically from \`main\`. Image: \`ghcr.io/${REPO,,}:${tag#v}\`"
  if ! changed "$COMMITS" "$CORRECTIONS" "${PICTURES[@]}"; then
    printf '\n**Merged work.** No change to the Pokémon data, Balance corrections or pictures.\n'
  fi
  if changed "$COMMITS"; then
    printf '\n**Data bump.** The Showdown commit the Pokémon data comes from moved:\n\n'
    data_bump
  fi
  if changed "$CORRECTIONS"; then
    printf '\n**Balance-corrections change.** `%s` changed in:\n\n' "$CORRECTIONS"
    changes "$CORRECTIONS"
  fi
  if changed "${PICTURES[@]}"; then
    printf '\n**Sprites and Item icons.** The committed pictures changed.\n'
  fi
  printf '\n## Changes since %s\n\n' "$previous"
  changes
} >"$notes"

gh release create "$tag" --repo "$REPO" --title "$tag" --notes-file "$notes" \
  --verify-tag --latest=false
