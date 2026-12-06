"""Lists every agent-facing text file with its size and class: python3 inventory.py > results/inventory.tsv
Run from the commit the eval started from (git show a2bb989:...) to see the text as it was."""

import re
import subprocess
import sys

rev = sys.argv[1] if len(sys.argv) > 1 else "HEAD"
files = subprocess.run(
    ["git", "ls-tree", "-r", "--name-only", rev], capture_output=True, text=True, check=True
).stdout.split()

LOCAL_SKILL_EDITS = {"pr", "to-spec", "to-tickets", "setup-matt-pocock-skills"}
RUNBOOKS = {"preview.md", "patch-day.md", "adding-a-regulation.md", "conventions.md"}


def classify(path: str) -> str | None:
    if path in ("CLAUDE.md", "CONTEXT.md"):
        return "mixed: see the claim tables"
    if path == "README.md":
        return "human onboarding; constant across conditions"
    if m := re.match(r"\.claude/skills/([^/]+)/", path):
        local = " (locally edited)" if m.group(1) in LOCAL_SKILL_EDITS else ""
        return f"generic workflow skill, vendored from mattpocock/skills{local}: judgment"
    if path == "skills-lock.json":
        return "skill install record: restates the skills folder"
    if path.startswith("docs/adr/"):
        return "decision record: judgment (why) plus history; parts restate code"
    if path.startswith("docs/wiki/"):
        name = path.rsplit("/", 1)[1]
        return "runbook: partly restates scripts" if name in RUNBOOKS else "dated history log"
    if path.startswith("docs/research/"):
        return "research report: history"
    if path in ("docs/roadmap.md", "docs/risks.md"):
        return "planning notes for the maintainer"
    if path.startswith(".scratch/"):
        return "stale spec: restates shipped code"
    return None


print("path\tbytes\tclass")
for path in files:
    kind = classify(path)
    if kind:
        size = len(subprocess.run(["git", "show", f"{rev}:{path}"], capture_output=True).stdout)
        print(f"{path}\t{size}\t{kind}")
