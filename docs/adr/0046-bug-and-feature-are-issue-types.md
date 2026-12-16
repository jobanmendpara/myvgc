# 46. Bug and Feature are issue types, not labels

Date: 2026-12-11
Status: Superseded by ADR 48 (was: Accepted. Amends ADR 33).

## Context
ADR 33 kept the kind of an issue in labels (Feature, Bug, Improvement, Refactor, Chore and Decision) and did not use GitHub's issue types. The repo has three types, Task, Bug and Feature, and a personal account can't add more. Feature and Bug map one to one onto two of them. Improvement, Refactor, Chore and Decision would all become Task, and ADR 33 and CLAUDE.md rely on those names (the picture-gaps reporter files a Chore, and a decision still to be made is an issue labelled Decision).

## Decision
- **Every issue has a Type**: Bug, Feature, or Task for everything else, including wayfinder maps and tickets, specs and the Renovate dashboard.
- **The `Bug` and `Feature` labels are retired.** The Type says it, so a Bug or Feature carries no kind label.
- **`Improvement`, `Refactor`, `Chore` and `Decision` stay** as labels on issues of Type Task, because the Types can't tell them apart.
- **`wayfinder:*` and the Agent labels stay.** They are not kinds. (`spec` and `signed-off` were kept here too, and ADR 47 retires them.)
- **Scripts that file or find an issue use the Type**: the failure reporter files a Bug and finds its open report with `type:Bug`; the picture-gaps reporter files a Task labelled Chore.

## Consequences
- `gh issue create --type Bug|Task|Feature` sets the Type; `gh issue list --search 'type:Bug'` filters by it.
- The reporters need `GITHUB_TOKEN` to set a Type. The workflows' test run checks this after the change merges, and the two labels are deleted only after that.
- Retiring the labels strips them from existing issues, whose Types were set first.
- If an organisation owns the repo one day, Improvement, Refactor, Chore and Decision could become custom Types, and this ADR can be replaced.
