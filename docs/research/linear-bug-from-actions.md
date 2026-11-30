# Opening a Linear Bug when a release or deploy fails

Checked 2026-11-30 for MyVGC (DEV-368, part of the map DEV-363 "Balance patches reach MyVGC automatically").

## Question

When the release workflow (or a deploy step after it) fails, how does GitHub Actions open a Bug in Linear (team DEV, project MyVGC, label Bug)? GitHub Issues here are mirrors of Linear, so the issue must be made in Linear, never in GitHub. Which way is simplest and reliable? What permissions does the key need? How are repeats kept from opening duplicates? How does the failure still show if Linear is down?

## Answer

- **Call Linear's GraphQL API with `curl` and `jq`.** No maintained, official Linear action creates issues. Linear's only Actions action syncs releases. Community actions exist, but they add a third-party dependency that would hold the key.
- **Use a personal API key, restricted.** Give it only Read, Create issues and Create comments, and limit it to team DEV. Store it as the repository secret `LINEAR_API_KEY`. An OAuth app with `actor=app` is the upgrade if the Bugs should be filed by "MyVGC CI" rather than the maintainer, at the cost of a token exchange on every run.
- **Put the reporter in its own workflow on `workflow_run`.** It runs when Release (or a future Deploy) completes, and acts only when the conclusion is `failure`. One file covers every workflow, `release.yml` stays as it is, and the secret is only read by a workflow file that runs from `main`.
- **Avoid duplicates by finding first.** Each failing workflow gets a fixed title, such as "Release workflow failed". The reporter looks for an open Bug in DEV with that title. If one exists, it adds a comment with the new run's link. If none does, it creates one. A `concurrency` group stops two failures racing to create two Bugs.
- **Failing visibly needs no extra work.** The failed Release run is already red, whatever the reporter does. The reporter uses `curl --fail-with-body` and checks the GraphQL body, so if Linear is down or rejects the call, the reporter run goes red too. GitHub tells the person who triggered a run when it fails, if their notification settings ask for it.

## Sources and findings

### Calling Linear's API

- Endpoint `https://api.linear.app/graphql`. A personal API key goes in the header as `Authorization: <API_KEY>`, without `Bearer`. An OAuth token uses `Authorization: Bearer <ACCESS_TOKEN>`. ([Linear: GraphQL API](https://linear.app/developers/graphql))
- `issueCreate` takes `input: { title, description, teamId }` and returns `success` and the `issue`. With no `stateId`, the issue goes to the team's first Backlog state, or Triage if the team uses Triage. ([Linear: GraphQL API](https://linear.app/developers/graphql))
- `IssueCreateInput` also has `projectId`, `labelIds`, `priority` and `stateId`. `CommentCreateInput` has `issueId` and `body`. `IssueFilter` has `title` (a string comparator), `labels`, `state`, `team` and `project`; `TeamFilter` has `key`. (Linear's public schema, [`packages/sdk/src/schema.graphql`](https://github.com/linear/linear/blob/master/packages/sdk/src/schema.graphql), read 2026-11-30)
- Filters: string comparators include `eq`, `in`, `nin`, `contains` and `startsWith`. A label filter such as `labels: { name: { eq: "Bug" } }` matches issues with at least one such label. Fields in one filter are joined with AND. ([Linear: Filtering](https://linear.app/developers/filtering))
- Rate limits for API keys: 2,500 requests an hour and 3,000,000 complexity points an hour, shared by all of one user's keys. Going over returns HTTP 429 with the error code `RATELIMITED` and a `Retry-After` header. ([Linear: Rate limiting](https://linear.app/developers/rate-limiting)) A reporter makes two calls per failure, so this never matters.

### Personal API key or OAuth app

- **Personal API key.** Made in Settings > Account > Security & Access. Each key can have full access to what the user can reach, or be restricted to "Read, Write, Admin, Create issues, Create comments". It can also be limited to specific teams. Admins can always make keys; Members only if an admin allows it. ([Linear: API and Webhooks](https://linear.app/docs/api-and-webhooks))
- **OAuth app, client credentials.** A server-to-server app can get a token with `grant_type=client_credentials` and a `scope` at `POST https://api.linear.app/oauth/token`, after client credentials are turned on for the app. These tokens use the `app` actor, last 30 days and have no refresh token. ([Linear: OAuth 2.0 authentication](https://linear.app/developers/oauth-2-0-authentication))
- `actor=app` means "Resources are created as the application. Use this for agents and service accounts." It is not a permission; permissions come from scopes. The scopes this needs are `read` (always present), `issues:create` ("creating and updating issues, creating their attachments…") and `comments:create` ("creating new issue comments… Does not allow editing comments"). ([Linear: OAuth 2.0 authentication](https://linear.app/developers/oauth-2-0-authentication))

Comparison:

| | Personal API key | OAuth app (client credentials) |
| --- | --- | --- |
| Secrets | 1 (`LINEAR_API_KEY`) | 2 (client ID and secret) |
| Calls per run | the GraphQL calls | one token call, then the GraphQL calls |
| Bug's creator | the maintainer | the app |
| Least privilege | Read + Create issues + Create comments, team DEV only | `read,issues:create,comments:create` (no team limit found in the docs) |
| Expiry | none unless revoked | token lasts 30 days, fetched fresh each run |

The personal key is simpler, and its team limit is tighter than anything the OAuth docs offer. Its one drawback is that Bugs show the maintainer as creator. Linear doesn't usually notify you about your own actions, so the maintainer may not get a notification for a new Bug (not checked in Linear's docs). If that matters, assign the Bug to the maintainer in `issueCreate` (`assigneeId`), or move to the OAuth app.

### No official Linear action for this

Linear's GitHub organisation (`github.com/linear`, listed 2026-11-30) has one Actions repository, [`linear/linear-release-action`](https://github.com/linear/linear-release-action). Its README: "GitHub Action for syncing deployments with Linear releases". It creates or updates Linear releases from commits; it doesn't open issues. Issue-creating actions on GitHub, such as `jamesacklin/linear-app-create-issue-action` and `korosuke613/linear-app-create-issue-action`, are community projects. A short `curl` script is less code to trust than any of them.

### GitHub Actions: when the reporter runs

- `workflow_run` with `types: [completed]` runs after the named workflow ends, whatever its result. The workflow checks `github.event.workflow_run.conclusion == 'failure'` to act only on failures. It triggers only if the workflow file is on the default branch. It "is able to access secrets and write tokens, even if the previous workflow was not". Chains stop at three levels. ([GitHub: Events that trigger workflows, `workflow_run`](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run))
- The alternative is a last job inside `release.yml` with `needs: [smoke, build, publish]` and `if: failure()`. "If you have a chain of dependent jobs, `failure()` returns `true` if any ancestor job fails." Without a status function, `success()` applies by default. ([GitHub: Expressions, status check functions](https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#status-check-functions))
- Secrets and forks: "secrets are not passed to the runner when a workflow is triggered from a forked repository." ([GitHub: Events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) Release runs on a tag push, which a fork can't make here, and `workflow_run` always runs the file on `main`. So a pull request can't run the reporter with the key until its change is merged. `.github/**` is already a risky path behind the maintainer's `approved` label (`risky-change-gate.yml`).
- Notifications: with email or web notifications on, a user is told when "workflow runs that you've triggered have completed". You can choose to hear only about failures. Scheduled runs notify the user who last set the cron. ([GitHub: Notifications for workflow runs](https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs))

Why `workflow_run` over `if: failure()`:

- One reporter for Release and a later Deploy, instead of one job in each.
- `release.yml` keeps no Linear secret and no Linear code.
- A failure anywhere, including a job added later, is caught by the run's conclusion, not by a `needs` list that has to be kept up to date.

Its costs: it only runs once on `main`, so it can't be tried in a pull request first; add `workflow_dispatch` to try it by hand. And it starts a few seconds after the failed run ends.

## Suggested workflow

Team, project and Bug label IDs go in repository variables (they are not secret). The team ID is `18131534-78d0-4eb6-958b-891cf9589e24` and the MyVGC project ID is `2ba54eca-9380-4b28-aa8d-017452d66ad0`; look up the Bug label's ID once. Untrusted values reach the script through `env`, never through `${{ }}` inside `run`.

```yaml
# .github/workflows/report-failure.yml
# When Release (or Deploy) fails, open a Bug in Linear, or comment on the open one.
name: Report a failed release

on:
  workflow_run:
    workflows: [Release]   # add Deploy when it exists
    types: [completed]

permissions: {}

# One at a time, so two failures can't both create a Bug.
concurrency:
  group: report-failure
  cancel-in-progress: false

jobs:
  report:
    if: github.event.workflow_run.conclusion == 'failure'
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Open or update the Bug in Linear
        env:
          LINEAR_API_KEY: ${{ secrets.LINEAR_API_KEY }}
          TEAM_ID: ${{ vars.LINEAR_TEAM_ID }}
          PROJECT_ID: ${{ vars.LINEAR_PROJECT_ID }}
          BUG_LABEL_ID: ${{ vars.LINEAR_BUG_LABEL_ID }}
          WORKFLOW: ${{ github.event.workflow_run.name }}
          RUN_URL: ${{ github.event.workflow_run.html_url }}
          REF: ${{ github.event.workflow_run.head_branch }}
          SHA: ${{ github.event.workflow_run.head_sha }}
        run: |
          set -euo pipefail

          gql() {
            local res
            res=$(curl -sS --fail-with-body --retry 3 --retry-all-errors --max-time 30 \
              -H "Authorization: $LINEAR_API_KEY" -H 'Content-Type: application/json' \
              --data "$1" https://api.linear.app/graphql)
            # GraphQL can answer 200 with errors; treat those as failures too.
            jq -e '.errors == null' <<< "$res" > /dev/null || { echo "$res" >&2; exit 1; }
            echo "$res"
          }

          title="$WORKFLOW workflow failed"
          body="$WORKFLOW failed on \`$REF\` (\`${SHA:0:7}\`).

          Run: $RUN_URL"

          found=$(gql "$(jq -n --arg title "$title" '{
            query: "query($title: String!) { issues(first: 1, filter: {
              title: { eq: $title }, team: { key: { eq: \"DEV\" } },
              labels: { name: { eq: \"Bug\" } },
              state: { type: { nin: [\"completed\", \"canceled\"] } } }) { nodes { id url } } }",
            variables: { title: $title } }')")
          id=$(jq -r '.data.issues.nodes[0].id // empty' <<< "$found")

          if [ -n "$id" ]; then
            res=$(gql "$(jq -n --arg id "$id" --arg body "Failed again. $body" '{
              query: "mutation($id: String!, $body: String!) { commentCreate(input: { issueId: $id, body: $body }) { success } }",
              variables: { id: $id, body: $body } }')")
            jq -e '.data.commentCreate.success' <<< "$res" > /dev/null
            url=$(jq -r '.data.issues.nodes[0].url' <<< "$found")
          else
            res=$(gql "$(jq -n --arg title "$title" --arg body "$body" \
              --arg team "$TEAM_ID" --arg project "$PROJECT_ID" --arg label "$BUG_LABEL_ID" '{
              query: "mutation($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { url } } }",
              variables: { input: { title: $title, description: $body, teamId: $team,
                projectId: $project, labelIds: [$label] } } }')")
            jq -e '.data.issueCreate.success' <<< "$res" > /dev/null
            url=$(jq -r '.data.issueCreate.issue.url' <<< "$res")
          fi

          echo "Linear Bug: $url" >> "$GITHUB_STEP_SUMMARY"
```

What it does when things go wrong:

- **Linear is down or slow.** `curl` retries three times, then fails. The reporter run goes red, next to the already red Release run.
- **The key is revoked or lacks a permission.** Linear answers with an error. The `.errors` check fails the step and prints the answer.
- **The same failure repeats.** The open Bug gets a comment per run. Once the Bug is Done or Canceled, the next failure opens a new one.
- **Someone renames the Bug.** The title no longer matches, so the next failure opens a new Bug. Acceptable: a renamed Bug is one somebody is working on.

## Open points

- Whether Linear notifies a user about an issue their own API key created was not checked. If the maintainer must be told, set `assigneeId` or use an OAuth app.
- The OAuth docs don't say whether a client-credentials app can be limited to one team, so the personal key is the narrower choice today.
- Deploy doesn't exist yet. When it does, add its workflow name to `workflows:`; nothing else changes.
