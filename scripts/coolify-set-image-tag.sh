#!/usr/bin/env bash
# Sets the image tag of one Coolify application, without deploying it, and checks that Coolify kept
# it (ADR 49, ADR 50). The "Promote UAT version to PROD" workflow (.github/workflows/promote.yml) runs it to pin
# Production to the Release being promoted, before scripts/coolify-deploy.sh deploys it, and again
# to put the old tag back when that deploy never finished. The "Deploy UAT" workflow
# (.github/workflows/deploy.yml) runs it to pin UAT to each Release before deploying it. Research:
# docs/research/coolify-uat-prod-promotion.md (a pinned tag is two calls: save the tag, then deploy).
#
#   COOLIFY_URL=https://coolify.example COOLIFY_TOKEN=… COOLIFY_APP_UUID=… IMAGE_TAG=0.4.9 \
#     scripts/coolify-set-image-tag.sh
#
# The token needs Coolify's `read` and `write` abilities.
#
# It writes `previous=<the tag before>` to GITHUB_OUTPUT, if set, once it has read it, so the
# workflow can put it back.
#
# Exit codes:
#   0   the application's tag is now IMAGE_TAG (also when it already was: nothing is changed).
#   1   a setting is missing, IMAGE_TAG isn't a tag Docker accepts, Coolify refused or didn't answer
#       a call, or it answered but the tag read back isn't IMAGE_TAG.
# No -e: each failing call is checked where it happens, so its reply can be shown.
set -uo pipefail

fail() {
  echo "::error title=Image tag not set::$1"
  exit 1
}

for name in COOLIFY_URL COOLIFY_TOKEN COOLIFY_APP_UUID IMAGE_TAG; do
  [[ -n ${!name:-} ]] || fail "$name is not set."
done
# Docker's rule for a tag, so nothing else reaches the request body.
[[ $IMAGE_TAG =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$ ]] || fail "'$IMAGE_TAG' is not an image tag."

base=${COOLIFY_URL%/}
app="$base/api/v1/applications/$COOLIFY_APP_UUID"
auth="Authorization: Bearer $COOLIFY_TOKEN"

# Sets `tag` to the application's image tag. Not run in $( ), so its `fail` ends the script.
read_tag() {
  local body
  body=$(curl -sS --fail-with-body --max-time 30 -H "$auth" -H 'Accept: application/json' "$app") ||
    fail "Coolify didn't give the application $COOLIFY_APP_UUID: $body"
  tag=$(jq -re '.docker_registry_image_tag // empty' <<<"$body" 2>/dev/null) ||
    fail "Coolify's application $COOLIFY_APP_UUID has no image tag: $body"
}

read_tag
before=$tag
[[ -z ${GITHUB_OUTPUT:-} ]] || echo "previous=$before" >>"$GITHUB_OUTPUT"
if [[ $before == "$IMAGE_TAG" ]]; then
  echo "The application's image tag is already $IMAGE_TAG."
  exit 0
fi

reply=$(jq -nc --arg tag "$IMAGE_TAG" '{docker_registry_image_tag: $tag}' |
  curl -sS --fail-with-body --max-time 30 -X PATCH -H "$auth" -H 'Accept: application/json' \
    -H 'Content-Type: application/json' --data @- "$app") ||
  fail "Coolify refused the image tag $IMAGE_TAG: $reply"

read_tag
after=$tag
[[ $after == "$IMAGE_TAG" ]] ||
  fail "Coolify accepted the image tag $IMAGE_TAG, but the application's tag is $after."
echo "Image tag changed from $before to $IMAGE_TAG."
