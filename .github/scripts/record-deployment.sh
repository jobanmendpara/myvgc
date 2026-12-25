#!/usr/bin/env bash
# Writes a GitHub Deployments record saying that a Release was deployed to an Environment, and how
# that ended, so what an Environment has run can be looked up (ADR 50). The "Deploy UAT" workflow runs it
# for UAT after each deploy; tested by scripts/record-deployment.test.ts.
#
# The record points at the Release's tag. GitHub makes the Environment on its first record, and
# marks the earlier successful records inactive when a new one succeeds; a failed one leaves them.
#
# Reads from the environment:
#   GH_TOKEN         for `gh`, with `deployments: write`
#   REPO             owner/name
#   ENVIRONMENT      `UAT` or `Production`; GitHub is told that only `Production` is a production one
#   SEEN_VERSION     the version the Environment was seen serving, without the `v`. Empty when nobody
#                    saw it: the Hosted version check failed, was skipped or never ran.
#   RELEASED_VERSION the version just released, without the `v`. Empty for a run by hand. Only a
#                    failure falls back to it: the image tag may have moved on, so a success is
#                    recorded only for a version that was seen.
#   RESULT           `success` or `failure`
#   RUN_URL          the workflow run
#   ENVIRONMENT_URL  the Environment's public address (optional)
#
# With no version to name, it records nothing, with a warning, rather than guess one.
#
# Exits 1 when GitHub refuses a call.
set -euo pipefail

: "${REPO:?}" "${ENVIRONMENT:?}" "${RESULT:?}" "${RUN_URL:?}"

version=${SEEN_VERSION:-}
if [[ -z $version && $RESULT != success ]]; then version=${RELEASED_VERSION:-}; fi
if [[ -z $version ]]; then
  echo "::warning title=Deployment not recorded::The version deployed to $ENVIRONMENT is not known, so no Deployments record was written."
  exit 0
fi

fail() {
  echo "::error title=Deployment not recorded::$ENVIRONMENT was deployed ($RESULT), but GitHub refused $1."
  exit 1
}

# GitHub's defaults would merge main into the tag and refuse a commit whose checks aren't all green.
id=$(jq -n --arg version "$version" --arg environment "$ENVIRONMENT" '{
    ref: "v\($version)",
    environment: $environment,
    description: "Release \($version)",
    auto_merge: false,
    required_contexts: [],
    production_environment: ($environment == "Production")
  }' | gh api -X POST "repos/$REPO/deployments" --input - --jq .id) ||
  fail "the Deployments record"

jq -n --arg state "$RESULT" --arg run "$RUN_URL" --arg url "${ENVIRONMENT_URL:-}" '
  {state: $state, log_url: $run} + (if $url == "" then {} else {environment_url: $url} end)
' | gh api -X POST "repos/$REPO/deployments/$id/statuses" --input - --silent ||
  fail "the record's status"

echo "Recorded Release $version on $ENVIRONMENT: $RESULT."
