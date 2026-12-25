# What the scripts that talk to Orbit, the tracker (ADR 48), share. Sourced, not run. Needs `curl`,
# `jq`, ORBIT_URL (the address, with no path) and ORBIT_TOKEN (an API token with Tasks: Write on the
# project). Call `orbit_connect` first, outside `$(...)`: it finds the project and remembers its
# statuses and labels, which every other function looks up by name.
#
# The repo's Actions logs are public and Orbit's address isn't, so nothing here prints the address
# or a reply: errors name the method, the path and Orbit's error code, curl's own messages are
# dropped (they hold the host name, which GitHub's masking of ORBIT_URL would miss), and tasks are
# named by identifier, such as MYVGC-12, never by URL.
#
# ORBIT_PROJECT_KEY (MYVGC) picks the project; ORBIT_RETRIES (3) is how often curl retries a busy or
# failing server. ORBIT_CONNECT_TIMEOUT (10) and ORBIT_MAX_TIME (30) are the seconds one try may take
# to connect and in all. A call that gets no answer says how far curl got, so a hang from a GitHub
# runner shows whether it stuck at DNS, the connection, TLS or the reply (MYVGC-896). When it never
# connected, the error also names the runner's public IP, asked of ORBIT_IP_URL (empty: don't ask),
# so the hosting provider can be asked what became of that address's packets (MYVGC-872).

: "${ORBIT_TOKEN:?ORBIT_TOKEN is not set}"
: "${ORBIT_URL:?ORBIT_URL is not set}"

# orbit_api <method> <path> [curl arguments]: prints the reply's body, or fails saying why.
orbit_api() {
  local method=$1 path=$2 reply out code dns connect tls first status=0
  shift 2
  reply=$(mktemp) || return 1
  # The token goes in through a config file, so it isn't in the process list. The timings are curl's
  # for the last try: 0 for a step it never finished.
  out=$(curl -s -X "$method" "$@" \
    --config <(printf 'header = "Authorization: Bearer %s"\n' "$ORBIT_TOKEN") \
    --retry "${ORBIT_RETRIES:-3}" --connect-timeout "${ORBIT_CONNECT_TIMEOUT:-10}" \
    --max-time "${ORBIT_MAX_TIME:-30}" -o "$reply" \
    -w '%{http_code} %{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer}' \
    "${ORBIT_URL%/}/api/public/v1$path" 2>/dev/null) || status=$?
  read -r code dns connect tls first <<<"$out"
  if ((status != 0)); then
    local progress
    progress=$(orbit_progress "$status" "${dns:-0}" "${connect:-0}" "${tls:-0}" "${first:-0}")
    [[ $progress != 'never connected' ]] || progress+=$(orbit_runner_ip)
    echo "Orbit didn't answer $method $path (curl exit $status): $progress." >&2
  elif [[ $code != 2?? ]]; then
    status=1
    echo "Orbit refused $method $path: HTTP $code $(jq -r '.code // empty' "$reply" 2>/dev/null)" >&2
  else
    cat "$reply"
  fi
  rm -f "$reply"
  # Always 1, so a caller can't mistake curl's exit code for one of its own.
  ((status == 0)) || return 1
}

# orbit_progress <curl exit status> <dns> <connect> <tls> <first byte>: curl's times in seconds, 0 for
# a step it never finished, as a sentence about the last step it did finish. Holds no address.
orbit_progress() {
  local zero='^0*\.?0*$'
  if [[ $1 == 6 ]]; then
    echo "couldn't look up the host"
  elif [[ $3 =~ $zero ]]; then
    if [[ $2 =~ $zero && $1 == 28 ]]; then
      echo "stuck looking up the host"
    else
      echo "never connected"
    fi
  elif [[ $4 =~ $zero && $5 =~ $zero ]]; then
    echo "connected in $3 s but got no reply"
  elif [[ $5 =~ $zero ]]; then
    echo "connected in $3 s and finished TLS at $4 s, but got no reply"
  else
    echo "connected in $3 s, reply began at $5 s"
  fi
}

# orbit_runner_ip: " from <this machine's public IPv4>", or nothing when that can't be learned.
orbit_runner_ip() {
  local url=${ORBIT_IP_URL-https://checkip.amazonaws.com} ip
  [[ -n $url ]] || return 0
  ip=$(curl -s -4 --fail --max-time 5 "$url" 2>/dev/null) || return 0
  [[ $ip =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || return 0
  echo " from $ip"
}

# orbit_send <method> <path> <JSON body>: a write. The key makes a retried create safe: Orbit
# answers the repeat with the first one's result.
orbit_send() {
  orbit_api "$1" "$2" -H 'Content-Type: application/json' \
    -H "Idempotency-Key: $(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')" --data-binary "$3"
}

# orbit_list <path> [curl arguments]: every page of a list, as one JSON array.
orbit_list() {
  local path=$1 cursor page items='[]' next=()
  shift
  while :; do
    page=$(orbit_api GET "$path" -G -d limit=100 "$@" ${next[@]+"${next[@]}"}) || return 1
    # Both on stdin, since 100 tasks with their descriptions can be too long for an argument.
    items=$(printf '%s\n' "$items" "$page" | jq -cs '.[0] + .[1].items') || return 1
    cursor=$(jq -r '.next_cursor // empty' <<<"$page") || return 1
    [[ -n $cursor ]] || break
    next=(--data-urlencode "cursor=$cursor")
  done
  printf '%s\n' "$items"
}

orbit_connect() {
  local key=${ORBIT_PROJECT_KEY:-MYVGC} me projects
  me=$(orbit_api GET /me) || return 1
  orbit_ws="/workspaces/$(jq -r '.workspace.id' <<<"$me")"
  # One page, and this list takes no `limit`: Orbit refuses a parameter it doesn't know.
  projects=$(orbit_api GET "$orbit_ws/projects") || return 1
  orbit_project=$(jq -r --arg key "$key" '.items | map(select(.key == $key)) | first | .id // empty' <<<"$projects")
  if [[ -z $orbit_project ]]; then
    echo "The token can't see a project with the key $key." >&2
    return 1
  fi
  orbit_statuses=$(orbit_list "$orbit_ws/projects/$orbit_project/statuses") || return 1
  orbit_labels=$(orbit_list "$orbit_ws/projects/$orbit_project/labels") || return 1
}

# orbit_id <statuses or labels, as JSON> <name>: the id of the one with that name, or a failure, so
# that a renamed status or label is noticed.
orbit_id() {
  jq -er --arg name "$2" 'map(select(.name == $name)) | first | .id // empty' <<<"$1" || {
    echo "The Orbit project has no status or label named \"$2\"." >&2
    return 1
  }
}

# orbit_category <status id>: unstarted, started, completed, cancelled or duplicate.
orbit_category() {
  jq -r --arg id "$1" 'map(select(.id == $id)) | first | .category // empty' <<<"$orbit_statuses"
}

# find_open_task <title>: the newest open task whose title is exactly <title>, as JSON, or nothing.
# Orbit's search also matches part of a title or a description, so the exact match is made here.
find_open_task() {
  local found
  found=$(orbit_list "$orbit_ws/tasks" -d "project_id=$orbit_project" --data-urlencode "q=$1") || return 1
  jq -c --arg title "$1" --argjson statuses "$orbit_statuses" '
    ($statuses | map(select(.category == "unstarted" or .category == "started") | .id)) as $open
    | map(select(.title == $title and (.status_id | IN($open[])))) | first // empty' <<<"$found"
}

# task_comments <task>: its comments, oldest first, as a JSON array.
task_comments() {
  orbit_list "$orbit_ws/tasks/$1/comments"
}

# comment_on_task <task> <body>
comment_on_task() {
  orbit_send POST "$orbit_ws/tasks/$1/comments" "$(jq -n --arg body "$2" '{body: $body}')" >/dev/null
}

# create_task <title> <description> <label> [assignee's user id]: creates it at To Do and prints its
# identifier. With no id, or an empty one, it is assigned to nobody.
create_task() {
  local status label body
  status=$(orbit_id "$orbit_statuses" 'To Do') || return 1
  label=$(orbit_id "$orbit_labels" "$3") || return 1
  body=$(jq -n --arg project "$orbit_project" --arg status "$status" --arg label "$label" \
    --arg title "$1" --arg description "$2" --arg assignee "${4:-}" \
    '{project_id: $project, status_id: $status, label_ids: [$label], title: $title, description: $description}
     + if $assignee == "" then {} else {assignee_ids: [$assignee]} end')
  body=$(orbit_send POST "$orbit_ws/tasks" "$body") || return 1
  jq -r '.identifier' <<<"$body"
}
