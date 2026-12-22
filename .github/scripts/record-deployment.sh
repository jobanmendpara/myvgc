#!/usr/bin/env bash
# Writes a GitHub Deployments record saying that a Release was deployed to an Environment, and how
# that ended, so what an Environment has run can be looked up (ADR 50). The Deploy workflow runs it
# for UAT after each deploy; tested by scripts/record-deployment.test.ts.
#
# The record points at the Release's tag. GitHub makes the Environment on its first record, and
# marks the earlier successful records inactive when a new one succeeds; a failed one leaves them.
#
# Reads from the environment:
#   GH_TOKEN         for `gh`, with `deployments: write`
#   REPO             owner/name
#   ENVIRONMENT      UAT
#   VERSION          the Release version, without the `v`. Empty when nobody knows it (a run by hand
#                    whose Hosted version check failed or was skipped): then it records nothing, with
#                    a warning, rather than guess a commit.
#   RESULT           `success` or `failure`
#   RUN_URL          the workflow run
#   ENVIRONMENT_URL  the Environment's public address (optional)
#
# Exits 1 when GitHub refuses a call.
set -euo pipefail

: "${REPO:?}" "${ENVIRONMENT:?}" "${RESULT:?}" "${RUN_URL:?}"

if [[ -z ${VERSION:-} ]]; then
  echo "::warning title=Deployment not recorded::The version deployed to $ENVIRONMENT is not known, so no Deployments record was written."
  exit 0
fi

fail() {
  echo "::error title=Deployment not recorded::$ENVIRONMENT was deployed ($RESULT), but GitHub refused $1."
  exit 1
}

# GitHub's defaults would merge main into the tag and refuse a commit whose checks aren't all green.
id=$(jq -n --arg version "$VERSION" --arg environment "$ENVIRONMENT" '{
    ref: "v\($version)",
    environment: $environment,
    description: "Release \($version)",
    auto_merge: false,
    required_contexts: [],
    production_environment: false
  }' | gh api -X POST "repos/$REPO/deployments" --input - --jq .id) ||
  fail "the Deployments record"

jq -n --arg state "$RESULT" --arg run "$RUN_URL" --arg url "${ENVIRONMENT_URL:-}" '
  {state: $state, log_url: $run} + (if $url == "" then {} else {environment_url: $url} end)
' | gh api -X POST "repos/$REPO/deployments/$id/statuses" --input - --silent ||
  fail "the record's status"

echo "Recorded Release $VERSION on $ENVIRONMENT: $RESULT."
