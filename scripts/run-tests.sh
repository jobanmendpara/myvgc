#!/usr/bin/env bash
# Runs the tests in bounded foreground steps. The harness moves a foreground command to the
# background after 180 seconds and a full `pnpm test` can take longer, so agents run the tests
# through this script, as they wait for CI with scripts/wait-for-checks.sh (#200, DEV-240).
#
#   scripts/run-tests.sh [--changed] <scratchpad>/<n>-test.log
#
# Name the log after the work, in your scratchpad, so two agents never share one (or set TEST_LOG
# instead of passing it). The script starts the run detached, writes everything the tests print to
# that log, and waits up to 170 seconds. Call it again with the same log until it exits 0 or 1: a
# run still going at the deadline keeps going, and the next call waits for it. Once a result has
# been reported, the next call starts a new run.
#
# Filter the log, not the run: read it with `tail` or `grep` once the script exits, so a failure's
# message is always there to read.
#
#   --changed    while building: `pnpm test` in each package under apps/ and packages/ with files
#                changed since the merge base with origin/main (committed, staged, unstaged or
#                untracked), and in every package that depends on one, so a change to
#                packages/core also runs apps/api and apps/web; plus `pnpm test:scripts` when
#                scripts/ or e2e/scripts/ changed. With nothing affected it says so and runs
#                nothing. A change to the root package.json, the lockfile, the workspace file or a
#                tsconfig reaches every package, and the script says to run the whole suite.
#   (no flag)    the whole suite, `pnpm test`: run it once, at the end of the work.
#
# CI still runs every check on the PR; a local pass is the first check, not the last.
#
# Exit codes:
#   0   the tests passed, or nothing was affected and none ran (the output says which).
#   1   the tests failed: the output ends with the tail of the log and a last line holding the log
#       path and the failing-test summary. Read the log for the rest.
#   2   the run is still going at the deadline, or git didn't answer by then: call it again.
#   3   an unexpected error, such as a failing `git fetch`, or a run that died without a result.
#   64  no log path, a bad flag or a bad setting.
#
# The git steps (`git fetch origin main`, the merge base) run here, as the worktree guard refuses a
# `$(git merge-base ...)` in an agent's own command (docs/wiki/parallel-agents.md). They select
# what `pnpm --filter "...[origin/main]" test` would, which can't be used directly: it finds nothing
# in a worktree nested in another checkout (pnpm looks for the first `.git` directory above it) or
# for a change outside apps/*, packages/* and e2e.
#
# RUN_TESTS_TIMEOUT and RUN_TESTS_INTERVAL (seconds) override the wait and the time between checks
# on the run. scripts/run-tests.test.ts (`pnpm test:scripts`) tests the script with a stub `pnpm`.
set -Eeuo pipefail
# An unexpected error exits 3, so it is never mistaken for failed tests (1). -E carries the trap into
# functions and command substitutions.
trap 'exit 3' ERR

self=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")
root=$(dirname "$(dirname "$self")")

# The detached run: `run-tests.sh __run <exit file> full` or
# `run-tests.sh __run <exit file> changed <with|without>-test-scripts <package dir>...`. Writes the exit
# status to <exit file> when done, which is how the next call knows the run has finished.
if [[ ${1:-} == __run ]]; then
  exit_file=$2 mode=$3
  shift 3
  cd "$root"
  status=0
  echo "[run-tests] started $(date '+%Y-%m-%d %H:%M:%S')"
  if [[ $mode == full ]]; then
    echo '$ pnpm test'
    pnpm test || status=$?
  else
    test_scripts=$1
    shift
    if (($# > 0)); then
      filters=()
      for dir in "$@"; do filters+=(--filter "...{$dir}"); done
      echo "\$ pnpm ${filters[*]} test"
      pnpm "${filters[@]}" test || status=$?
    fi
    if [[ $test_scripts == with-test-scripts ]]; then
      echo '$ pnpm test:scripts'
      other=0
      pnpm test:scripts || other=$?
      if ((status == 0)); then status=$other; fi
    fi
  fi
  echo "[run-tests] finished with exit status $status"
  echo "$status" >"$exit_file.tmp"
  mv "$exit_file.tmp" "$exit_file"
  exit 0
fi

timeout=${RUN_TESTS_TIMEOUT:-170}
interval=${RUN_TESTS_INTERVAL:-1}

usage() {
  echo "usage: scripts/run-tests.sh [--changed] <scratchpad>/<n>-test.log   (or set TEST_LOG instead)" >&2
  echo "RUN_TESTS_TIMEOUT and RUN_TESTS_INTERVAL must be whole seconds." >&2
  exit 64
}

mode=full
log=${TEST_LOG:-}
for arg in "$@"; do
  case $arg in
    --changed) mode=changed ;;
    -*) usage ;;
    *) log=$arg ;;
  esac
done
if [[ -z $log || ! $timeout =~ ^[0-9]+$ || ! $interval =~ ^[0-9]+$ ]]; then usage; fi
if [[ $log != /* ]]; then log=$PWD/$log; fi
mkdir -p "$(dirname "$log")"
pid_file=$log.pid
exit_file=$log.exit

start=$SECONDS
deadline=$((start + timeout))
echo "Waiting up to ${timeout}s for the tests (log: $log)."

# Exits 2, saying what is still going.
out_of_time() {
  echo "$1 after $((SECONDS - start))s. Run this script again with the same log path ($log)."
  exit 2
}

# Runs a command until the deadline at most, as scripts/wait-for-checks.sh does: one still running
# then is stopped (SIGTERM, then SIGKILL a second later), and this returns 124.
by_deadline() {
  "$@" &
  local pid=$!
  while kill -0 "$pid" 2>/dev/null; do
    if ((SECONDS >= deadline)); then
      kill "$pid" 2>/dev/null || true
      sleep 1
      kill -KILL "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
      return 124
    fi
    sleep 0.2
  done
  wait "$pid"
}

# Whether process $1 is running (a zombie, finished but not yet collected, isn't).
alive() {
  local state
  state=$(ps -o stat= -p "$1" 2>/dev/null) || return 1
  [[ -n $state && $state != Z* ]]
}

# Starts a command in a session of its own, so the harness ending this call doesn't end the run.
detach() {
  if command -v setsid >/dev/null 2>&1; then
    setsid "$@"
  else
    perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV' -- "$@"
  fi
}

# Prints a line and adds it to the log.
say() {
  echo "$1"
  echo "$1" >>"$log"
}

# Works out what a change affects and sets run_args (what `__run` is given after the exit file).
# Says what it found, and exits 0 when nothing is affected.
plan_changed() {
  local status=0 base changed file first second rest list dir dirs='' gone=''
  local test_scripts=without-test-scripts whole_suite_needed=false count=0
  by_deadline git fetch --quiet origin main || status=$?
  if ((status == 124)); then out_of_time "git fetch didn't answer"; fi
  if ((status != 0)); then
    echo "git fetch origin main failed, so there is no merge base to compare with." >&2
    exit 3
  fi
  base=$(git merge-base HEAD origin/main)
  changed=$({
    git diff --name-only --no-renames "$base"
    git ls-files --others --exclude-standard
  } | sort -u)
  while IFS= read -r file; do
    [[ -n $file ]] || continue
    count=$((count + 1))
    IFS=/ read -r first second rest <<<"$file"
    case $first in
      apps | packages)
        # A file directly in apps/ or packages/ belongs to no package. A package the change deleted
        # has nothing to test, and pnpm's filter for it would match nothing and exit 0.
        if [[ -z $rest || " $dirs $gone " == *" $first/$second "* ]]; then
          :
        elif [[ -d $first/$second ]]; then
          dirs+=" $first/$second"
        else
          gone+=" $first/$second"
        fi
        ;;
    esac
    case $file in
      scripts/* | e2e/scripts/*) test_scripts=with-test-scripts ;;
      package.json | pnpm-lock.yaml | pnpm-workspace.yaml | tsconfig*.json) whole_suite_needed=true ;;
    esac
  done <<<"$changed"

  list=${dirs# }
  say "Changed since the merge base with origin/main (${base:0:9}): $count files."
  say "Affected packages, with their dependents: ${list:-none}."
  for dir in $gone; do say "$dir no longer exists, so it has no tests to run."; done
  if [[ $test_scripts == with-test-scripts ]]; then say "scripts/ or e2e/scripts/ changed: test:scripts runs."; fi
  if [[ $whole_suite_needed == true ]]; then
    say "The root package.json, the lockfile, the workspace file or a tsconfig changed, which reaches every package: run the whole suite (without --changed) before you finish."
  fi
  if [[ -z $dirs && $test_scripts == without-test-scripts ]]; then
    say "Nothing affected, no tests ran."
    say "Log: $log"
    exit 0
  fi
  # dirs is a list of paths with no spaces.
  # shellcheck disable=SC2206
  run_args=(changed "$test_scripts" $dirs)
}

# Reports a finished run's result and clears its state, so the next call starts a new run.
finish() {
  local code summary
  code=$(<"$exit_file")
  rm -f "$pid_file" "$exit_file"
  if [[ $code == 0 ]]; then
    echo "Tests passed after $((SECONDS - start))s on this call."
    echo "Log: $log"
    exit 0
  fi
  echo "--- the last 40 lines of $log ---"
  tail -n 40 "$log"
  # vitest's own "Tests  1 failed | 2 passed" lines, whichever package printed them.
  summary=$(grep -E '(Test Files|Tests) +[0-9]+ .*failed' "$log" | sed -E 's/^.*(Test Files|Tests) +/\1 /' | tail -n 3 | paste -sd ';' - || true)
  echo "Tests failed (exit status $code). Full unfiltered output in log: $log${summary:+ | $summary}"
  exit 1
}

if [[ -f $pid_file ]]; then
  echo "A run is already going for $log: waiting for it, not starting another."
else
  rm -f "$exit_file"
  run_args=(full)
  : >"$log"
  if [[ $mode == changed ]]; then
    cd "$root"
    plan_changed
  fi
  detach "$self" __run "$exit_file" "${run_args[@]}" </dev/null >>"$log" 2>&1 &
  echo $! >"$pid_file"
  echo "Started the tests (${run_args[0]}); the output goes to $log."
fi

while true; do
  if [[ -f $exit_file ]]; then finish; fi
  if ! alive "$(<"$pid_file")"; then
    # It may have written its result as it ended.
    if [[ -f $exit_file ]]; then finish; fi
    rm -f "$pid_file"
    echo "The run ended without a result (killed?). Its log is $log. Run this script again to start over."
    exit 3
  fi
  if ((SECONDS >= deadline)); then out_of_time 'The tests are still running'; fi
  sleep "$interval"
done
