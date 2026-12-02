# 37. Main's required checks apply to admins

Date: 2026-12-02
Status: Accepted (DEV-404).

## Context
`main` requires the checks `check`, `smoke / smoke` and `risky-change-gate` before a PR merges. Until 2026-12-02 its branch protection had `enforce_admins` off, so an admin could merge a PR at once and skip all three. Interactive agent sessions work with the maintainer's token, which is an admin. Only a line in CLAUDE.md ("never run a plain `gh pr merge`") stopped an agent from merging that way, by mistake or to get around a failing check. That also made the risky-path gate (DEV-289) advisory: any agent holding the token could merge around it.

The bypass wasn't in use. From 2026-11-15, when protection went on, to 2026-12-02 nothing was pushed to `main` directly, and none of the last 100 merged PRs merged before its required checks finished. No workflow needs admin rights on `main`: auto-release pushes only tags, which branch protection doesn't cover, and nothing pushes commits to `main`.

## Decision
- **`enforce_admins` is on.** The required checks apply to everyone, the maintainer included, so neither a plain `gh pr merge` nor `gh pr merge --admin` gets a PR past them.
- **Emergency bypass is a deliberate toggle.** In an emergency the maintainer turns it off (`gh api -X DELETE repos/jobanmendpara/myvgc/branches/main/protection/enforce_admins`), merges, and turns it back on (`gh api -X POST …/enforce_admins`). Agents never turn it off.
- Interactive sessions keep the maintainer's token for now. Giving them their own identity without admin rights, as DEV-256 did for factory agents, stays open as a separate question.

## Consequences
- The risky-path gate is binding: a PR that changes a risky path merges only once the maintainer adds the `approved` label.
- An admin token can still change branch protection itself, so the guard against an agent turning `enforce_admins` off is this ADR and CLAUDE.md, not GitHub.
- A fix that must land while CI is broken takes the toggle above, about two extra commands.
