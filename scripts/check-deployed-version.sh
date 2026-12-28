#!/usr/bin/env bash
# After Coolify reports a deploy `finished`, checks from outside that the Environment answers and
# serves the version just released (#639). That only proves the new container passed its health
# check; this proves the public address reaches a working release. The "Deploy UAT" workflow
# (.github/workflows/deploy.yml) runs it for UAT after scripts/coolify-deploy.sh, passing the variables
# MYVGC_URL_UAT and COOLIFY_APP_UUID_UAT as MYVGC_URL and COOLIFY_APP_UUID (ADR 49).
#
#   MYVGC_URL=https://myvgc.example RELEASED_VERSION=0.4.1 COOLIFY_URL=… COOLIFY_APP_UUID=… \
#     COOLIFY_TOKEN_SET=true scripts/check-deployed-version.sh
#
# COOLIFY_TOKEN_SET is `true` when the secret COOLIFY_TOKEN is set. The check needs only to know
# whether a deploy was asked for, not the token itself, so the workflow passes this instead.
#
# It requests $MYVGC_URL/api/health (`healthSchema` in packages/core: `status` and `version`, the
# Release version without the `v`) until the answer is good or the window ends.
#
# RELEASED_VERSION is the version just released or promoted, without the `v`. A good answer is HTTP
# 200 with status `ok` and exactly that version (ADR 50, MYVGC-898): each Environment's image tag is
# pinned to it, so an older or a newer version both mean something else is running. This holds after
# a rollback and for a Hotfix (0.4.7-hotfix.1) alike. With no RELEASED_VERSION, as when "Deploy UAT"
# is run by hand to redeploy whatever UAT's image tag is, any Release or Hotfix version passes: it is
# logged and compared with nothing.
#
# On a good answer it writes `version=<the version seen>` to GITHUB_OUTPUT, if set.
#
# Exit codes:
#   0   a good answer came (the log names the version seen), or the check has nothing to ask:
#       COOLIFY_URL, COOLIFY_APP_UUID or COOLIFY_TOKEN is not set (COOLIFY_TOKEN_SET isn't `true`;
#       a self-hoster's fork: a notice), or only MYVGC_URL is not set (a warning, since the deploy
#       happened and went unchecked).
#   1   the window ended without a good answer: nothing answered, a status other than 200 (the
#       API answers 503 when its database doesn't), a status other than `ok`, no version (an
#       untagged build), or a version other than RELEASED_VERSION. The message names the last
#       thing seen, and, for another version, both versions. The failed run opens a Bug in Orbit
#       (report-failure.yml).
#
# VERSION_CHECK_TIMEOUT (default 150) is the window in seconds: the retries cover the host taking a
# moment to switch to the new container. VERSION_CHECK_INTERVAL (default 10) is the wait between
# requests; each request gives up after 10 seconds, so a 150 s window ends within about 3 minutes.
# No -e: each failing call is checked where it happens, so its reply can be shown.
set -uo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/../.github/scripts/runner-ip.sh"

if [[ -z ${COOLIFY_URL:-} || ${COOLIFY_TOKEN_SET:-} != true || -z ${COOLIFY_APP_UUID:-} ]]; then
  echo "::notice title=Hosted version check skipped::COOLIFY_URL, COOLIFY_TOKEN or COOLIFY_APP_UUID (for UAT, the variable COOLIFY_APP_UUID_UAT) is not set, so nothing was deployed to check."
  exit 0
fi
if [[ -z ${MYVGC_URL:-} ]]; then
  echo "::warning title=Hosted version check skipped::MYVGC_URL, the Environment's public address (for UAT, the variable MYVGC_URL_UAT), is not set, so the deployed version was not checked."
  exit 0
fi

timeout=${VERSION_CHECK_TIMEOUT:-150}
interval=${VERSION_CHECK_INTERVAL:-10}
released=${RELEASED_VERSION:-}
url="${MYVGC_URL%/}/api/health"
semver='^[0-9]+\.[0-9]+\.[0-9]+$'
hotfix='^[0-9]+\.[0-9]+\.[0-9]+-hotfix\.[0-9]+$'

if [[ -n $released && ! $released =~ $semver && ! $released =~ $hotfix ]]; then
  echo "::error title=Hosted version check failed::RELEASED_VERSION '$released' is not a version such as 0.4.1 or 0.4.1-hotfix.1."
  exit 1
fi

# Asks the host once. Sets `served` when it names a version, and `problem` unless the answer is
# good. Returns 0 for a good answer.
check() {
  local out code body status
  served=
  out=$(curl -sS --max-time 10 -w '%{http_code}' -H 'Accept: application/json' "$url" 2>&1)
  code=${out: -3}
  body=${out%???}
  if [[ ! $code =~ ^[0-9]{3}$ || $code == 000 ]]; then
    problem="$url didn't answer: $out$(never_connected_note "$out")"
    return 1
  fi
  status=$(jq -re '.status' <<<"$body" 2>/dev/null)
  served=$(jq -re '.version // empty' <<<"$body" 2>/dev/null)
  if [[ $code != 200 ]]; then
    problem="$url answered $code: $body"
  elif [[ $status != ok ]]; then
    problem="$url answered status '$status': $body"
  elif [[ -z $served ]]; then
    problem="$url answered no version (an untagged build?): $body"
  elif [[ ! $served =~ $semver && ! $served =~ $hotfix ]]; then
    problem="$url answered the version '$served', which is not a version such as 0.4.1."
  elif [[ -n $released && $served != "$released" ]]; then
    problem="it serves $served, not the $released just released."
  else
    return 0
  fi
  return 1
}

problem=
attempts=0
deadline=$((SECONDS + timeout))
while :; do
  attempts=$((attempts + 1))
  if check; then
    [[ -z ${GITHUB_OUTPUT:-} ]] || echo "version=$served" >>"$GITHUB_OUTPUT"
    if [[ -z $released ]]; then
      echo "MyVGC serves $served ($url answered ok); run by hand, so there is no release to compare."
    else
      echo "MyVGC serves $served, the version just released ($url answered ok)."
    fi
    exit 0
  fi
  echo "Attempt $attempts: $problem"
  ((SECONDS + interval < deadline)) || break
  sleep "$interval"
done
want="a version"
[[ -z $released ]] || want="version $released"
echo "::error title=Hosted version check failed::Coolify finished the deploy, but the hosted MyVGC is not serving $want after $attempts requests in $timeout seconds: $problem"
exit 1
