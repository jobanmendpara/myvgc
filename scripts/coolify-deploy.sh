#!/usr/bin/env bash
# Asks Coolify to redeploy MyVGC, then waits for the deployment to finish (DEV-380). The Deploy
# workflow (.github/workflows/deploy.yml) runs it after each release; Coolify pulls the image that
# `:latest` names now. Research: docs/research/coolify-redeploy.md on research/coolify-redeploy.
#
#   COOLIFY_URL=https://coolify.example COOLIFY_TOKEN=… COOLIFY_APP_UUID=… scripts/coolify-deploy.sh
#
# Exit codes:
#   0   the deployment's status is `finished`, or COOLIFY_URL, COOLIFY_TOKEN or COOLIFY_APP_UUID is
#       not set, so there is nothing to deploy to (a self-hoster's fork, or before hosting exists).
#       Then it prints a GitHub Actions notice and asks Coolify nothing.
#   1   the deploy failed: Coolify refused it, queued nothing (some refusals answer 200, so the
#       reply must carry a `deployment_uuid`), ended it as `failed`, `cancelled-by-user` or
#       `skipped` (as when someone redeploys in Coolify at the same moment, a false alarm
#       worth knowing about), a queue-full 429 (also passing), didn't answer the status poll COOLIFY_POLL_ERRORS times in a row, or didn't
#       reach a final status within COOLIFY_DEPLOY_TIMEOUT seconds.
#
# COOLIFY_DEPLOY_TIMEOUT (default 900) covers the image pull, migrations and the health check
# (ADR 35); COOLIFY_POLL_INTERVAL (default 5) is the wait between polls, and COOLIFY_POLL_ERRORS
# (default 3) the poll failures in a row it puts up with.
# No -e: each failing call is checked where it happens, so its reply can be shown.
set -uo pipefail

if [[ -z ${COOLIFY_URL:-} || -z ${COOLIFY_TOKEN:-} || -z ${COOLIFY_APP_UUID:-} ]]; then
  echo "::notice title=Deploy skipped::COOLIFY_URL, COOLIFY_TOKEN or COOLIFY_APP_UUID is not set, so nothing was deployed."
  exit 0
fi

timeout=${COOLIFY_DEPLOY_TIMEOUT:-900}
interval=${COOLIFY_POLL_INTERVAL:-5}
max_errors=${COOLIFY_POLL_ERRORS:-3}
base=${COOLIFY_URL%/}
auth="Authorization: Bearer $COOLIFY_TOKEN"

fail() {
  echo "::error title=Deploy failed::$1"
  exit 1
}

if ! reply=$(curl -sS --fail-with-body --max-time 30 -X POST \
  -H "$auth" -H 'Accept: application/json' \
  "$base/api/v1/deploy?uuid=$COOLIFY_APP_UUID"); then
  fail "Coolify refused the deploy: $reply"
fi

deployment=$(jq -r '.deployments[0].deployment_uuid // empty' <<<"$reply" 2>/dev/null)
[[ -n $deployment ]] || fail "Coolify queued no deployment: $reply"
echo "Deployment $deployment queued."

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
