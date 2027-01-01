# 43. Every merge releases the next patch version

Date: 2026-12-11
Status: Accepted (#855). Amends ADR 34 and ADR 42 (what releases by itself). Amended by ADR 49 and ADR 50: a Release no longer reaches Production by itself, and `latest` follows Production, not the merge. Amended by ADR 55: a merge that changes only the iOS shell releases nothing.

## Context
ADR 34 releases the next patch version only when a merge into `main` is a Data bump or a Balance-corrections change, and ADR 42 adds an image bump. Every other merge, which is nearly all the work done on tickets, leaves the version where it was, so a version number doesn't say which tickets' work an install has. Nothing in the app reads the version either: the three `package.json` files say `0.0.0`, and the number exists only as a git tag and an image tag.

## Decision
- **Every push to `main` releases.** `auto-release.yml` no longer asks which files changed: each push waits for CI's `check`, tags the next patch version (`v0.3.7` → `v0.3.8`) and releases it, as ADR 34 does for a bump. A merge that changes only docs, the wiki or CI files releases too: a carve-out would need a rule for what counts as shipped, and the cost is a few extra builds.
- **The Release version is the tag.** It is the `vX.Y.Z` tag. The image tag is the same number without the `v` (`0.3.8`), and the number without the `v` is what the app reports. The `package.json` files stay at `0.0.0`: nothing stamps them and nothing commits a version back to `main`.
- **Patch only, by itself.** The count goes up from the highest `vX.Y.Z` tag. Only the maintainer moves the minor or major number, by pushing that tag by hand (`v0.4.0`); the next merge is then `v0.4.1`. An issue's kind or label doesn't choose the bump.
- **The app shows it.** The image build is given the number (`MYVGC_RELEASE_VERSION`), the Hono API serves it, and the web app shows it in Settings. The public `GET /api/health` carries it as `version`, bare, with the `status`, on the 503 body too; the Admin page's Game data section reads the same value, so neither can disagree. A build without a tag, such as development, reports `null`, which the web app shows as "Unreleased build".

## Consequences
- Each merge builds a two-platform image and asks the hosted install to redeploy, so merges that used to cost nothing now cost a release. Merges close together release one after another, as ADR 34's concurrency group already orders them, except that GitHub keeps only the newest waiting job in a group: a merge whose tag job is cancelled in favour of a later one gets no release of its own, and the later release, whose commit includes it, carries it. So closely spaced merges can share a release.
- The patch number says little about the size of a change, as ADR 34 accepted.
- A release that can't pass CI's `check` still stops before tagging, so a broken `main` isn't released; the reporter opens a Bug as before.
- Self-hosters on `:latest` get a new image after every merge, not only after a data change. Pinning `MYVGC_VERSION` stays the way to hold back.
- A tag the maintainer pushes by hand at the same moment as a merge can leave one commit carrying two version tags and releasing twice, with `:latest` on whichever publishes last; a re-run of the tag job reuses the highest. `docs/wiki/shipping-flow.md` notes it.
- `.github/` is a risky path, so the change needs the maintainer's `approved` label.
