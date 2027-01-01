# 55. A merge that changes only the iOS shell releases nothing

Date: 2027-01-01
Status: Accepted (MYVGC-974). Amends ADR 43 and ADR 50.

## Context
The iOS shell (`ios-shell/`) is a thin app that opens `https://myvgc.app`. It lived on its own branch, `main-mobile`, while it was a trial. The maintainer is keeping it, and in `main` a web change and the shell change it needs can ship together. ADR 43 releases every merge, but none of the shell is in the image: it is built and installed from a Mac. A Release of only shell changes would be the previous image under a new number, deployed to UAT for nothing.

## Decision
- **The shell lives in `main`.** There is no long-lived branch for it.
- **A push releases nothing when everything changed since the last Release tag is in `ios-shell/` or `.github/workflows/ios-shell.yml`.** ADR 43 turned down a rule for what counts as shipped; this one names only files that can't reach the image. Docs and other `.github` changes still release.
- **A shell-only commit doesn't hold back a bot Release.** The check for a Promotion without the maintainer (ADR 50) passes over it.

## Consequences
- The shell has no version of its own here. What is on a phone is whatever was last installed from a checkout.
- A merge that also changes anything else, such as a web change with its shell change, releases as before.
- A new path that belongs only to the shell has to be added to both scripts, or its merges release.
