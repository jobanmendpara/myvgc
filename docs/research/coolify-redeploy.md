# Redeploying MyVGC on Coolify when `:latest` moves

Checked 2026-11-30 for MyVGC (DEV-365, part of the map DEV-363). Coolify v4.7.10 (released 2026-11-28) is the version read, both its docs at coolify.io/docs and its source at the `v4.7.10` tag of [coollabsio/coolify](https://github.com/coollabsio/coolify/tree/v4.7.10).

## Summary

- **Coolify does not watch the registry.** Its docs describe no polling of image tags, and the deploy code only pulls when a deployment runs. Something has to ask for the redeploy.
- **Use the deploy API from the release workflow.** After the image is pushed, `POST /api/v1/deploy?uuid=<app uuid>` with a Bearer token. Redeploying a mutable tag pulls whatever the tag points to now.
- **The token needs `deploy` to trigger and `read` to check the result.** The API has to be turned on for a self-hosted Coolify, and its IP allowlist has to let GitHub's runners in.
- **`curl --fail` alone does not catch a failed deploy.** The trigger answers 200 once the deployment is queued, and even some refusals come back as 200. The workflow has to take the `deployment_uuid` from the reply and poll `GET /api/v1/deployments/{uuid}` until the status is final; only `finished` is a success.
- **Run MyVGC as a "Docker Image" application, not a Compose one.** Docker Image apps get rolling updates: Coolify starts the new container, waits for its health check, and only then stops the old one. If the new one is unhealthy, the old one keeps running and the deployment is marked `failed`. Compose apps get none of this.
- **Turn on Coolify's own health check** (`/api/health` on port 3000). For a Docker Image app, Coolify does not read the image's `HEALTHCHECK`; with its own check off, it treats the new container as healthy as soon as it starts.
- **Migrations run while the old version still serves.** In a rolling update, the new container starts, migrates the shared database (ADR 15) and only then replaces the old one. A migration must not break the previous release during that overlap.
- **Watchtower's original repo is archived.** `containrrr/watchtower` was archived on 2025-12-17. The active fork is `nicholas-fedor/watchtower` (image `nickfedor/watchtower`, v1.24.2 on 2026-11-25). Its own README says it is not for production. Document it only as an optional extra for self-hosters using `compose.yaml`.

## Ways Coolify can redeploy

| Way | What starts it | Reports failure to CI? | Notes |
| --- | --- | --- | --- |
| Deploy API / deploy webhook | `POST /api/v1/deploy` from CI | Yes, by polling the deployment | The "Deploy webhook URL" in the app's Webhooks tab is this same endpoint. |
| Redeploy button | A person | No | Pulls the tag again. |
| Restart | A person | No | The docs say Restart also pulls the saved image reference again. |
| Deploy by tag | `POST /api/v1/deploy?tag=<name>` | Same as the API | Deploys every resource with that Coolify tag. |
| Registry polling | Nothing | n/a | Not offered. A request for it ([coollabsio/coolify#2500](https://github.com/coollabsio/coolify/issues/2500)) was closed in 2024; the docs do not describe it. |
| Git push webhooks | Git provider | n/a | Only for Git-based apps; the Docker Image page says those apps do not use automatic Git deployments. |

Sources: [Docker Image deployments](https://coolify.io/docs/applications/deployments/docker-image) ("Redeploying the same mutable tag pulls the image currently published under that tag." "Restart also pulls the saved image reference again."), [GitHub Actions guide](https://coolify.io/docs/knowledge-base/git/github/github-actions).

## The deploy API

### Endpoint

- `POST /api/v1/deploy` with query parameters (or a JSON body) `uuid` (comma-separated list allowed), `tag`, `force`, `pr`. Source: [Deploy by tag or UUID](https://coolify.io/docs/api-reference/api/operations/deploy-by-tag-or-uuid).
- The webhook URL Coolify shows is `<coolify base>/api/v1/deploy?uuid=<uuid>&force=false` (`generateDeployWebhook` in `bootstrap/helpers/shared.php`).
- It must be a POST. `GET /api/v1/deploy` is routed to a "POST required" reply (`routes/api.php`, line 161).
- v4.7.10 also accepts `cancel_previous` (`none`, `queued` or `building`), which cancels older deployments of the same app (`DeployController::deploy`).

### Auth

- Header `Authorization: Bearer <token>`. The token is `<id>|<secret>`; send it whole. Source: [Authorization](https://coolify.io/docs/api-reference/authorization).
- Permissions ([Permissions](https://coolify.io/docs/api-reference/permissions)): `deploy` "triggers deployments, restarts, stops, cancellations, and deploy webhooks". The status endpoint needs `read`: `routes/api.php` puts `POST /deploy` behind `api.ability:deploy` and `GET /deployments/{uuid}` behind `api.ability:read`. So a token with `deploy` and `read`, and nothing else, does the job.
- On a self-hosted Coolify, an administrator has to turn API access on first. The instance-wide API switch and IP allowlist apply to every request, even with `root`. GitHub-hosted runners have no fixed IPs, so the allowlist must allow them (or be open).

### What the trigger returns

From `app/Http/Controllers/Api/DeployController.php` at v4.7.10:

| Case | Status | Body |
| --- | --- | --- |
| Queued | 200 | `{"deployments":[{"message":"Application <name> deployment queued.","resource_uuid":"…","deployment_uuid":"…"}]}` |
| Token lacks rights on that app | **200** | `{"deployments":[{"message":"Unauthorized to deploy this application.","resource_uuid":"…"}]}`, no `deployment_uuid` |
| Skipped by the queue | 200 | a message and a `deployment_uuid` |
| UUID not found in the token's team | 404 | `{"message":"No resources found."}` |
| Bad parameters | 400 | `{"message":"…"}` |
| Deployment queue full | 429 | `{"message":"…"}` with `Retry-After: 60` |
| Bad or missing token | 400 / 401 | `{"message":"…"}` |

So a 200 only means "accepted or explained". The workflow should fail when `deployments[0].deployment_uuid` is missing.

The official GitHub Actions guide stops at `curl --fail --request POST "$COOLIFY_WEBHOOK" --header "Authorization: Bearer $COOLIFY_TOKEN"` and does not wait for the result ([GitHub Actions guide](https://coolify.io/docs/knowledge-base/git/github/github-actions)).

### Waiting for the result

- `GET /api/v1/deployments/{uuid}` returns the deployment, including `status`, `deployment_url` and `docker_registry_image_tag`. 404 if unknown. Source: [Get deployment by UUID](https://coolify.io/docs/api-reference/api/operations/get-deployment-by-uuid).
- The docs do not list the status values. The source does (`app/Enums/ApplicationDeploymentStatus.php`): `queued`, `in_progress`, `finished`, `failed`, `cancelled-by-user`, `skipped`. The last four are final (`isFinal()`).
- A release job therefore polls every few seconds until the status is final, and fails unless it is `finished`. It should also have a timeout: the health check's start period plus retries times interval, plus the image pull.

A sketch of the step (not tested against a live Coolify):

```sh
resp=$(curl -sS --fail-with-body -X POST "$COOLIFY_URL/api/v1/deploy?uuid=$COOLIFY_APP_UUID" \
  -H "Authorization: Bearer $COOLIFY_TOKEN")
id=$(jq -r '.deployments[0].deployment_uuid // empty' <<<"$resp")
[ -n "$id" ] || { echo "$resp"; exit 1; }
for _ in $(seq 120); do
  status=$(curl -sS --fail -H "Authorization: Bearer $COOLIFY_TOKEN" \
    "$COOLIFY_URL/api/v1/deployments/$id" | jq -r .status)
  case "$status" in
    finished) exit 0 ;;
    failed|cancelled-by-user|skipped) echo "Deploy $id: $status"; exit 1 ;;
  esac
  sleep 5
done
echo "Deploy $id timed out"; exit 1
```

## Health checks and rolling updates

### Docker Image applications

- Rolling updates apply to Nixpacks, Railpack, Static, Dockerfile and Docker Image apps. Coolify "waits for the replacement container's health check to pass" before stopping the old one, and "keeps the current container when the replacement becomes unhealthy". Source: [Rolling updates](https://coolify.io/docs/knowledge-base/rolling-updates).
- In the source (`ApplicationDeploymentJob::rolling_update` and `stop_running_container`), an unhealthy new container logs "New container is not healthy, rolling back to the old container.", calls `failDeployment()` and removes the new container. So the deployment's status becomes `failed` and the API poll sees it.
- Rolling updates are turned off, and the old container is stopped first, when the app maps a port to the host, uses a consistent container name, is a pull request preview, or sets a custom IP. MyVGC should be routed by Coolify's proxy, with no host port mapping.
- Without a health check, "a successfully started container is treated as ready". In the source, when Coolify's own check is off and `custom_healthcheck_found` is false, `health_check()` marks the new version healthy at once. `custom_healthcheck_found` is only set by parsing a Dockerfile's text (`Application::parseHealthcheckFromDockerfile`), and a Docker Image app has no Dockerfile in Coolify. So the `HEALTHCHECK` baked into MyVGC's image is not waited on. Turn on the check in the app's Healthcheck settings: HTTP, path `/api/health`, port 3000. The image is `node:24-alpine`, which has BusyBox `wget`, and Coolify's HTTP check runs inside the container with `curl` or `wget`. Source: [Health checks](https://coolify.io/docs/knowledge-base/health-checks).
- The MyVGC `HEALTHCHECK` uses a 20 s start period and 3 retries at 10 s. Coolify's defaults when nothing is parsed are a 5 s start period, 10 retries, 5 s interval (`parseHealthcheckFromDockerfile`). Set the start period long enough for migrations.

### Docker Compose applications

- "Rolling updates are not supported for Docker Compose applications." Source: [Rolling updates](https://coolify.io/docs/knowledge-base/rolling-updates).
- The deploy job runs `docker compose pull` and then `docker compose up -d`, with no `--wait` (`ApplicationDeploymentJob.php`, v4.7.10). So the old container is replaced straight away, and the deployment can be `finished` before the app is healthy. A failed start is not reported to the API caller.
- This is why the Docker Image application type fits a release workflow better. Postgres would be a separate Coolify database resource, and the uploads folder a persistent storage mounted at `/data`.

### Migrations on start-up

MyVGC runs its migrations when the server starts (ADR 15). In a rolling update:

1. The new container starts and migrates the database.
2. The old container keeps serving requests on the migrated database until the new one is healthy.
3. If the new one never becomes healthy, the old one keeps running, still on the migrated database.

So each migration has to leave the previous release working (add columns and tables first; drop or rename in a later release). This is not new to Coolify, but rolling updates make the overlap normal rather than rare.

## Watchtower for self-hosters

- [containrrr/watchtower](https://github.com/containrrr/watchtower) is archived. Its README says "This project is no longer maintained". The maintainers' [goodbye post](https://github.com/containrrr/watchtower/discussions/2135) (2025-12-17) names no successor and warns that some forks are low quality. Its last release is v1.7.1 (2023-11-11).
- The active fork is [nicholas-fedor/watchtower](https://github.com/nicholas-fedor/watchtower), image `nickfedor/watchtower`, docs at [watchtower.nickfedor.com](https://watchtower.nickfedor.com/). Latest release v1.24.2 (2026-11-25); pushed to on 2026-11-30. Its README: "We do **not** recommend using Watchtower in a commercial or production environment."
- How it would work with `compose.yaml` (from the fork's `docs/configuration/` pages):
  - Opt in per container: run Watchtower with `--label-enable` and put `com.centurylinklabs.watchtower.enable=true` on the `app` service only, so Postgres is never touched.
  - It polls the registry for a digest change. Default interval 24 hours (`--interval`), or a cron `--schedule`.
  - It pulls the new image, stops the old container and starts a new one with the same options. There is no rollback. With `--rolling-restart` it waits up to 5 minutes for a container's health check, then only logs a warning.
- How to document it: as an optional extra in the self-hosting docs, not in `compose.yaml` itself. Point out that it needs the Docker socket, that it follows whatever `MYVGC_VERSION` names (pinning a version stops updates), and that a failed update leaves the app down until someone looks. The plain alternative is to run `docker compose pull && docker compose up -d` when a release is announced.

## Open points

- The poll loop has not been run against a live Coolify; MyVGC's Coolify is not set up yet.
- Whether `GET /deployments/{uuid}` hides `logs` without `read:sensitive` was not checked. The status field is enough for CI.
