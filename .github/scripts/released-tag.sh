#!/usr/bin/env bash
# Decides which version a finished Release run released to UAT, from the tags that point at the
# commit it released (ADR 50, MYVGC-906). The "Deploy UAT" workflow (.github/workflows/deploy.yml)
# runs it on the tag names GitHub lists for that commit; tested by scripts/released-tag.test.ts.
#
# The tag names come one per line on standard input. The rule, in order:
#   1. A Release tag, `vX.Y.Z`, is deployed: the highest if the commit carries more than one.
#   2. Otherwise a Hotfix tag, `vX.Y.Z-hotfix.N`, which only the maintainer pushes, is deployed:
#      the highest if there is more than one.
#   3. Otherwise nothing is deployed. Every other pre-release tag (such as `v0.5.0-rc.1`) and any
#      other tag is left alone: its Release run builds an image but UAT doesn't get it.
#
# Writes to GITHUB_OUTPUT, if set:
#   deploy  `true` or `false`
#   tag     the version to deploy without the leading `v`, as /api/health serves it and as the
#           image is tagged (0.4.9, or 0.4.7-hotfix.1); empty when nothing is deployed
#
# Exits 0 either way: deciding not to deploy isn't a failure.
set -euo pipefail

tags=$(cat)

# The highest of the lines of $1 that match $2, or nothing.
highest() { grep -E "$2" <<<"$1" | sort -V | tail -n 1 || true; }

hotfix=false
tag=$(highest "$tags" '^v[0-9]+\.[0-9]+\.[0-9]+$')
if [[ -z $tag ]]; then
  tag=$(highest "$tags" '^v[0-9]+\.[0-9]+\.[0-9]+-hotfix\.[0-9]+$')
  [[ -z $tag ]] || hotfix=true
fi

if [[ -z $tag ]]; then
  echo "::notice title=Deploy skipped::No Release or Hotfix tag points at the commit released, so UAT isn't deployed."
  deploy=false
  version=
else
  deploy=true
  version=${tag#v}
  if [[ $hotfix == true ]]; then
    echo "Released the Hotfix $tag, so UAT is deployed with it."
  else
    echo "Released $tag, so UAT is deployed with it."
  fi
fi

[[ -z ${GITHUB_OUTPUT:-} ]] ||
  printf 'deploy=%s\ntag=%s\n' "$deploy" "$version" >>"$GITHUB_OUTPUT"
