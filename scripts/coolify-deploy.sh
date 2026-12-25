#!/usr/bin/env bash
# Asks Coolify to redeploy one Environment's MyVGC, then waits for the deployment to finish (DEV-380).
# The "Deploy UAT" workflow (.github/workflows/deploy.yml) runs it for UAT after each release, passing the
# variable COOLIFY_APP_UUID_UAT as COOLIFY_APP_UUID (ADR 49), and the "Promote UAT version to PROD" workflow
# (.github/workflows/promote.yml) for Production, with COOLIFY_APP_UUID_PROD, once
# scripts/coolify-set-image-tag.sh has pinned its tag. Coolify pulls the image that the tag set on
# that application names now. Research: docs/research/coolify-redeploy.md on research/coolify-redeploy.
#
#   COOLIFY_URL=https://coolify.example COOLIFY_TOKEN=… COOLIFY_APP_UUID=… scripts/coolify-deploy.sh
#
# Once Coolify has queued the deployment it writes `deployed=true` to GITHUB_OUTPUT, if set, so the
# workflow can tell a deploy, even one that then failed, from a skip. When the deploy request never
# connected it writes `never_connected=true` instead, before failing, so the workflow can try once
# more from another runner (MYVGC-872, MYVGC-915).
#
# Exit codes:
#   0   the deployment's status is `finished`, or COOLIFY_URL, COOLIFY_TOKEN or COOLIFY_APP_UUID is
#       not set, so there is nothing to deploy to (a self-hoster's fork, or before hosting exists).
#       Then it prints a GitHub Actions notice and asks Coolify nothing.
#   1   the deploy failed: Coolify refused it, queued nothing (some refusals answer 200, so the
#       reply must carry a `deployment_uuid`), ended it as `failed`, `cancelled-by-user` or
#       `skipped` (as when someone redeploys in Coolify at the same moment, a false alarm
#       worth knowing about), didn't answer the status poll COOLIFY_POLL_ERRORS times in a row, or
#       didn't reach a final status within COOLIFY_DEPLOY_TIMEOUT seconds. The failed run opens a
#       Bug in Orbit (report-failure.yml).
#
# A 429 from the trigger means Coolify's deploy queue is full, which clears in about a minute. The
# script waits the reply's `Retry-After` seconds (60 if it is missing or not a number of seconds,
# at most 120) and triggers once more. A second refusal of any kind fails, and any other first
# refusal fails at once.
#
# COOLIFY_DEPLOY_TIMEOUT (default 900) covers the image pull, migrations and the health check
# (ADR 35); COOLIFY_POLL_INTERVAL (default 5) is the wait between polls, and COOLIFY_POLL_ERRORS
# (default 3) the poll failures in a row it puts up with.
# No -e: each failing call is checked where it happens, so its reply can be shown.
set -uo pipefail

if [[ -z ${COOLIFY_URL:-} || -z ${COOLIFY_TOKEN:-} || -z ${COOLIFY_APP_UUID:-} ]]; then
  echo "::notice title=Deploy skipped::COOLIFY_URL, COOLIFY_TOKEN or COOLIFY_APP_UUID (for UAT, the variable COOLIFY_APP_UUID_UAT) is not set, so nothing was deployed."
  exit 0
fi

source "$(dirname "${BASH_SOURCE[0]}")/../.github/scripts/runner-ip.sh"

timeout=${COOLIFY_DEPLOY_TIMEOUT:-900}
interval=${COOLIFY_POLL_INTERVAL:-5}
max_errors=${COOLIFY_POLL_ERRORS:-3}
base=${COOLIFY_URL%/}
auth="Authorization: Bearer $COOLIFY_TOKEN"

fail() {
  echo "::error title=Deploy failed::$1"
  exit 1
}

headers=$(mktemp)
trap 'rm -f "$headers"' EXIT

# Asks Coolify to deploy and sets `reply` (the body), `code` (the HTTP status; 000 when nothing
# answered) and `connect` (curl's seconds to connect; 0 when it never did). Returns curl's own status: 0 only for a 2xx.
trigger() {
  local out status trailer
  out=$(curl -sS --fail-with-body --max-time 30 -X POST -D "$headers" -w '\n%{time_connect} %{http_code}' \
    -H "$auth" -H 'Accept: application/json' \
    "$base/api/v1/deploy?uuid=$COOLIFY_APP_UUID")
  status=$?
  trailer=${out##*$'\n'}
  reply=${out%$'\n'*}
  read -r connect code <<<"$trailer"
  [[ $code =~ ^[0-9]{3}$ ]] || code=000
  return "$status"
}

# Seconds to wait before the retry: the Retry-After header's value (in any case, the line ends in
# CR) if it is a whole number, else 60; at most 120. The length is checked before any arithmetic,
# so a value too long for bash's integers still waits 120.
retry_wait() {
  local value
  value=$(tr -d '\r' <"$headers" | sed -n 's/^[Rr][Ee][Tt][Rr][Yy]-[Aa][Ff][Tt][Ee][Rr]:[[:space:]]*//p' | tail -n 1)
  value=${value%%[[:space:]]*}
  [[ $value =~ ^[0-9]+$ ]] || {
    echo 60
    return
  }
  while [[ $value == 0?* ]]; do value=${value#0}; done
  ((${#value} <= 3 && value <= 120)) && echo "$value" || echo 120
}

if ! trigger; then
  # A connection that was never made isn't a refusal, and its log needs the runner's address.
  if [[ $code == 000 && $connect =~ ^0*\.?0*$ ]]; then
    [[ -z ${GITHUB_OUTPUT:-} ]] || echo "never_connected=true" >>"$GITHUB_OUTPUT"
    fail "Coolify didn't answer the deploy request: never connected$(runner_ip)."
  elif [[ $code == 429 ]]; then
    pause=$(retry_wait)
    echo "Coolify's deploy queue is full (429); trying again in $pause seconds."
    sleep "$pause"
    trigger || fail "Coolify refused the deploy again: $reply"
  else
    fail "Coolify refused the deploy: $reply"
  fi
fi

deployment=$(jq -r '.deployments[0].deployment_uuid // empty' <<<"$reply" 2>/dev/null)
[[ -n $deployment ]] || fail "Coolify queued no deployment: $reply"
echo "Deployment $deployment queued."
[[ -z ${GITHUB_OUTPUT:-} ]] || echo "deployed=true" >>"$GITHUB_OUTPUT"

errors=0
last=
deadline=$((SECONDS + timeout))
while ((SECONDS < deadline)); do
  if body=$(curl -sS --fail-with-body --max-time 30 \
    -H "$auth" -H 'Accept: application/json' \
    "$base/api/v1/deployments/$deployment") &&
    status=$(jq -re '.status' <<<"$body" 2>/dev/null); then
    errors=0
    if [[ $status != "$last" ]]; then
      echo "Deployment $deployment: $status"
      last=$status
    fi
    case $status in
      finished) exit 0 ;;
      failed | cancelled-by-user | skipped) fail "Deployment $deployment ended $status." ;;
    esac
  else
    errors=$((errors + 1))
    echo "Couldn't read deployment $deployment ($errors in a row): $body"
    ((errors < max_errors)) || fail "Coolify didn't answer for deployment $deployment."
  fi
  sleep "$interval"
done
fail "Deployment $deployment didn't finish within $timeout seconds (last status: ${last:-none})."
