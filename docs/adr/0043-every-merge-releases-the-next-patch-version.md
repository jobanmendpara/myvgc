# 43. Every merge releases the next patch version

Date: 2026-12-11
Status: Accepted (#855). Amends ADR 34 and ADR 42 (what releases by itself).

## Context
ADR 34 releases the next patch version only when a merge into `main` is a Data bump or a Balance-corrections change, and ADR 42 adds an image bump. Every other merge, which is nearly all the work done on tickets, leaves the version where it was, so a version number doesn't say which tickets' work an install has. Nothing in the app reads the version either: the three `package.json` files say `0.0.0`, and the number exists only as a git tag and an image tag.

## Decision
- **Every push to `main` releases.** `auto-release.yml` no longer asks which files changed: each push waits for CI's `check`, tags the next patch version (`v0.3.7` → `v0.3.8`) and releases it, as ADR 34 does for a bump. A merge that changes only docs, the wiki or CI files releases too: a carve-out would need a rule for what counts as shipped, and the cost is a few extra builds.
- **The Release version is the tag.** It is the `vX.Y.Z` tag, which is also the image tag. The `package.json` files stay at `0.0.0`: nothing stamps them and nothing commits a version back to `main`.
- **Patch only, by itself.** The count goes up from the highest `vX.Y.Z` tag. Only the maintainer moves the minor or major number, by pushing that tag by hand (`v0.4.0`); the next merge is then `v0.4.1`. An issue's kind or label doesn't choose the bump.
- **The app shows it.** The image build is given the tag, the Hono API serves it, and the web app shows it in Settings. A build without a tag, such as development, reports `dev`.

## Consequences
- Each merge builds a two-platform image and asks the hosted install to redeploy, so merges that used to cost nothing now cost a release. Merges close together release one after another, as ADR 34's concurrency group already orders them.
- The patch number says little about the size of a change, as ADR 34 accepted.
- A release that can't pass CI's `check` still stops before tagging, so a broken `main` isn't released; the reporter opens a Bug as before.
- Self-hosters on `:latest` get a new image after every merge, not only after a data change. Pinning `MYVGC_VERSION` stays the way to hold back.
- `.github/` is a risky path, so the change needs the maintainer's `approved` label.
