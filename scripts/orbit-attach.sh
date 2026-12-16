#!/usr/bin/env bash
# Attaches files, such as screenshots, to an Orbit task (ADR 48).
#
#   scripts/orbit-attach.sh <task> <file>...     for example: MYVGC-12 .preview/screenshots/*.png
#
# The Orbit MCP tool takes a file as text and at most 1 MiB, so this uses the API instead. It needs
# ORBIT_URL and ORBIT_TOKEN in the environment. Exits 64 on a bad call, and 1 when a file is missing
# (before it uploads any) or Orbit refuses one. Tested by scripts/orbit-attach.test.ts.
set -euo pipefail

if (($# < 2)) || [[ ! $1 =~ ^[A-Za-z][A-Za-z0-9_]*-[0-9]+$ ]]; then
  echo "usage: scripts/orbit-attach.sh <task, such as MYVGC-12> <file>..." >&2
  exit 64
fi
task=$1
shift
for file in "$@"; do
  if [[ ! -f $file ]]; then
    echo "No such file: $file" >&2
    exit 1
  fi
done

source "$(dirname "${BASH_SOURCE[0]}")/../.github/scripts/orbit.sh"
orbit_connect
for file in "$@"; do
  # Quoted inside -F, so a `;` or `,` in the name isn't read as curl syntax.
  orbit_api POST "$orbit_ws/tasks/$task/attachments" -F "file=@\"$file\"" >/dev/null
  echo "Attached $(basename "$file") to $task."
done
