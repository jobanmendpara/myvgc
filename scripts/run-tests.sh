#!/usr/bin/env bash
# Runs the tests in bounded foreground steps, for agents whose commands the harness moves to the
# background after 180 seconds (#200; the same limit as scripts/wait-for-checks.sh, DEV-240).
#
#   scripts/run-tests.sh [--changed] <log path>
#
# The log path is the argument or $TEST_LOG, and the script refuses to run without one. Name it
# after the work, such as the scratchpad's `<n>-test.log`, so two agents never share a log. The
# script starts the run detached, writing everything the tests print, unfiltered, to that log, and
# waits up to 170 seconds for it. A run still going at the deadline keeps going: call the script
# again with the same log path and it waits for that run. Once a run's result has been reported,
# the next call starts a new run.
#
#   (no flag)    the whole suite, `pnpm test`: for the one run at the end of the work.
#   --changed    only what the change affects, for while building: `pnpm test` in each
#                workspace package under apps/ and packages/ that has changed files since the
#                merge base with origin/main, and in every package that depends on it, so a change
#                to packages/core also runs apps/api and apps/web; plus `pnpm test:scripts` when
#                scripts/ or e2e/scripts/ changed. With nothing affected it says so and runs
#                nothing. Changed files are the committed, staged, unstaged and untracked ones.
#                Changes to the root package.json, the lockfile, the workspace file or a tsconfig
#                reach every package: the script says to run the whole suite for those.
#
# A local pass doesn't replace CI, which runs the checks on every PR.
#
# Exit codes:
#   0   the tests passed, or nothing was affected and none ran (the output says which).
#   1   the tests failed: the output ends with the tail of the log and a last line holding the log
#       path and the failing-test summary. Read the log, not a re-run.
#   2   the run is still going at the deadline, or git didn't answer by then: call it again.
#   3   an unexpected error, such as a failing `git fetch`, or a run that died without a result.
#   64  no log path, a bad flag or a bad setting.
#
# The git steps (`git fetch origin main`, the merge base) run here, so an agent never needs a
# `$(git merge-base ...)` of its own, which the worktree guard refuses
# (docs/wiki/parallel-agents.md). They run the way `pnpm --filter "...[origin/main]" test` would,
# except for the files outside the packages, because that filter finds nothing in a worktree nested
# in another checkout (pnpm looks for the first `.git` directory above it) or for a change outside
# apps/*, packages/* and e2e.
#
# RUN_TESTS_TIMEOUT and RUN_TESTS_INTERVAL (seconds) override the wait and the time between checks
# on the run. scripts/run-tests.test.ts (`pnpm test:scripts`) tests the script with a stub `pnpm`.
set -euo pipefail
# An unexpected error exits 3, so it is never mistaken for failed tests (1).
trap 'exit 3' ERR

self=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")
root=$(dirname "$(dirname "$self")")

# The detached run: `run-tests.sh __run <exit file> full` or
# `run-tests.sh __run <exit file> changed <0|1 for test:scripts> <package dir>...`. Writes the exit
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
    scripts=$1
    shift
    if (($# > 0)); then
      filters=()
      for dir in "$@"; do filters+=(--filter "...{$dir}"); done
      echo "\$ pnpm ${filters[*]} test"
      pnpm "${filters[@]}" test || status=$?
    fi
    if [[ $scripts == 1 ]]; then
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
  echo "usage: scripts/run-tests.sh [--changed] <log path>   (or set TEST_LOG instead of the path)" >&2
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
  local status=0 base changed file first second rest list dirs='' scripts=0 reach=0 count=0
  by_deadline git fetch --quiet origin main || status=$?
  if ((status == 124)); then out_of_time "git fetch didn't answer"; fi
  if ((status != 0)); then
    echo "git fetch origin main failed, so there is no merge base to compare with." >&2
    exit 3
  fi
  base=$(git merge-base HEAD origin/main)
  changed=$({
    git diff --name-only "$base"
    git ls-files --others --exclude-standard
  } | sort -u)
  while IFS= read -r file; do
    [[ -n $file ]] || continue
    count=$((count + 1))
    IFS=/ read -r first second rest <<<"$file"
    case $first in
      apps | packages)
        # A file directly in apps/ or packages/ belongs to no package.
        if [[ -n $rest && " $dirs " != *" $first/$second "* ]]; then dirs+=" $first/$second"; fi
        ;;
    esac
    case $file in
      scripts/* | e2e/scripts/*) scripts=1 ;;
      package.json | pnpm-lock.yaml | pnpm-workspace.yaml | tsconfig*.json) reach=1 ;;
    esac
  done <<<"$changed"

  list=${dirs# }
  say "Changed since the merge base with origin/main (${base:0:9}): $count files."
  say "Affected packages, with their dependents: ${list:-none}."
  if [[ $scripts == 1 ]]; then say "scripts/ or e2e/scripts/ changed: test:scripts runs."; fi
  if [[ $reach == 1 ]]; then
    say "The root package.json, the lockfile, the workspace file or a tsconfig changed, which reaches every package: run the whole suite (without --changed) before you finish."
  fi
  if [[ -z $dirs && $scripts == 0 ]]; then
    say "Nothing affected, no tests ran."
    say "Log: $log"
    exit 0
  fi
  # dirs is a list of paths with no spaces.
  # shellcheck disable=SC2206
  run_args=(changed "$scripts" $dirs)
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
