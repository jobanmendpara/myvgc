# What the scripts that report to GitHub Issues share: they open one issue per fixed title and
# comment on it while it stays open. Sourced, not run. Needs REPO (owner/name) and GH_TOKEN, which
# in a workflow is the built-in GITHUB_TOKEN with `issues: write`.

# find_open_issue <title> <type>: prints the open issue of that Type (Bug, Task or Feature) whose
# title is exactly <title>, as JSON with its number, title, url, body and comments, or nothing when there is none.
# The search matches loosely, so the exact match is made here.
find_open_issue() {
  local found
  found=$(gh issue list --repo "$REPO" --state open \
    --search "\"$1\" in:title type:$2" --limit 50 --json number,title,url,body,comments) || return 1
  jq -c --arg title "$1" 'map(select(.title == $title)) | first // empty' <<<"$found"
}

# comment_on_issue <number> <body>
comment_on_issue() {
  gh issue comment "$1" --repo "$REPO" --body "$2" >/dev/null
}

# create_issue <title> <body> <type> [label]: prints the new issue's URL. The Type is Bug, Task or
# Feature; the label is optional, for a kind the Types don't tell apart, such as Chore.
create_issue() {
  local label=()
  if [[ -n ${4:-} ]]; then label=(--label "$4"); fi
  gh issue create --repo "$REPO" --title "$1" --body "$2" --type "$3" ${label[@]+"${label[@]}"}
}
