# Conventions

Agreed with the user on 2026-11-11: the wiki lives in `docs/wiki/`.

- `index.md` lists every page with a one-line summary, grouped by category.
- One page covers one thing: a decision, a recurring problem, a subsystem or a preference. Link related pages to each other.
- Write history, not the present. Date every claim, and cite the commit for any claim about code (`jobanmendpara/myvgc@<sha>`). When something changes, add a new dated claim and mark the old one superseded rather than rewriting it.
- Sources (Orbit tasks, PRs, ADRs, subagent reports) are cited, never copied in. (Amended 2026-12-18, ADR 48: this said Linear issues until the moves to GitHub Issues and then Orbit; see the two lines at the end.) ADRs in `docs/adr/` stay the source of truth for decisions. This wiki records how the work went.
- Use the glossary in `CONTEXT.md`.
- From 2026-11-12 a daily scheduled check, set up by the chief-of-staff as a cron that lasts only as long as its session, lints the wiki (see [parallel agents](parallel-agents.md)). (Superseded 2026-11-16: the lint runs as a scheduled routine that starts its own session, so it no longer depends on the chief-of-staff's session.)
- On 2026-11-17 the user decided to keep two daily lints. The user's scheduled "Wiki lint" routine lints the wiki and opens a `chore/wiki-lint-<date>` PR (as with PR #207). The chief-of-staff's daily upkeep cron then works on `chore/wiki-upkeep-<date>` and adds only what that day's routine PR missed. This adds to the 2026-11-16 line above: the routine is the main lint, and the cron is not retired. See [parallel agents](parallel-agents.md), "Daily upkeep on 2026-11-17".
- From 2026-12-10 (the move to GitHub Issues, DEV-332, ADR 33; see [move to GitHub Issues](move-to-github-issues.md)) a "source" in the line above is a GitHub issue or PR, cited as `#N`. Cites of `DEV-N` on older pages name Linear issues, which are no longer the tracker, and stay as written. A lint PR now follows CLAUDE.md's rule: an issue titled "Wiki lint, <date>" labelled Chore, the branch `<n>-wiki-lint-<date>` and "Closes #<n>" in the PR body, where the 2026-11-17 line named `chore/wiki-lint-<date>` branches. (Added by the 2026-12-10 wiki lint.)
- From 2026-12-16 (the move to Orbit, ADR 48; see [move to Orbit](move-to-orbit.md)) a new issue is cited by its Orbit identifier, `MYVGC-N`, never by URL. Cites of `#N` name GitHub issues and PRs and stay as written. A lint PR's issue is an Orbit task labelled Chore, its branch `myvgc-<n>-wiki-lint-<date>`, and its PR body starts "Closes MYVGC-<n>".
