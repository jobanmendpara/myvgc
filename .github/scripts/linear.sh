# What the scripts that report to Linear share: they open one issue per fixed title in team DEV,
# project MyVGC, and comment on it while it stays open. Sourced, not run. Needs LINEAR_API_KEY.

# Not secret: Linear's IDs for team DEV and project MyVGC.
TEAM_ID=18131534-78d0-4eb6-958b-891cf9589e24
PROJECT_ID=2ba54eca-9380-4b28-aa8d-017452d66ad0

# Sends one GraphQL request and prints the answer. Fails on an HTTP error (after retries) and on an
# answer that carries `errors`, which Linear sends with HTTP 200.
gql() {
  local res
  if ! res=$(curl -sS --fail-with-body --retry 3 --retry-all-errors --max-time 30 \
    -H "Authorization: $LINEAR_API_KEY" -H 'Content-Type: application/json' \
    --data "$1" https://api.linear.app/graphql); then
    echo "Linear's API failed: $res" >&2
    return 1
  fi
  if ! jq -e '.errors == null' <<<"$res" >/dev/null 2>&1; then
    echo "Linear refused the request: $res" >&2
    return 1
  fi
  printf '%s\n' "$res"
}

# find_open_issue <title> <label> [more fields]: prints the answer to a search for the open issue in
# team DEV with that title and label, with its id, url and any more fields asked for.
find_open_issue() {
  local query
  query=$(jq -n --arg title "$1" --arg label "$2" --arg fields "${3:-}" '{
    query: "query($title: String!) { issues(first: 1, filter: {
      title: { eq: $title }, team: { key: { eq: \"DEV\" } }, labels: { name: { eq: \"\($label)\" } },
      state: { type: { nin: [\"completed\", \"canceled\"] } } }) { nodes { id url \($fields) } } }",
    variables: { title: $title } }')
  gql "$query"
}

# comment_on_issue <id> <body>
comment_on_issue() {
  local mutation res
  mutation=$(jq -n --arg id "$1" --arg body "$2" '{
    query: "mutation($id: String!, $body: String!) { commentCreate(input: { issueId: $id, body: $body }) { success } }",
    variables: { id: $id, body: $body } }')
  res=$(gql "$mutation") || return 1
  if ! jq -e '.data.commentCreate.success == true' <<<"$res" >/dev/null; then
    echo "Linear didn't add the comment: $res" >&2
    return 1
  fi
}

# create_issue <title> <description> <label id> <what to call it>: prints the new issue's URL.
create_issue() {
  local mutation res
  mutation=$(jq -n --arg title "$1" --arg body "$2" --arg team "$TEAM_ID" \
    --arg project "$PROJECT_ID" --arg label "$3" '{
    query: "mutation($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { url } } }",
    variables: { input: { title: $title, description: $body, teamId: $team,
      projectId: $project, labelIds: [$label] } } }')
  res=$(gql "$mutation") || return 1
  if ! jq -e '.data.issueCreate.success == true' <<<"$res" >/dev/null; then
    echo "Linear didn't create the $4: $res" >&2
    return 1
  fi
  jq -r '.data.issueCreate.issue.url' <<<"$res"
}
