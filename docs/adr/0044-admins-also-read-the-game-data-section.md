# 44. Admins also read the Game data section

Date: 2026-12-11
Status: Accepted (#749). Amends ADR 38.

## Context
ADR 38 gives the Admin role one meaning: an Admin may change the install's calendar on the Admin page, and nothing more. #749 adds a Game data section to the Admin page, so whoever runs an install can see which Pokémon data it serves and where that data came from, for instance to tell whether a Data bump or a Balance correction has reached it. The question was who may see it: everyone, a new role, or the Admins who already manage the install.

## Decision
- **An Admin may also read the Game data section.** It shows the MyVGC version, the Data version, the Showdown commits each calendar Regulation's data came from, with their dates and whether a Regulation is frozen, and the Balance corrections in force.
- **It is read-only.** Nothing in it can be edited, and it makes no outbound call: it reports what is built into the release and the install's calendar.
- **No new role.** `GET /api/admin/game-data` goes behind `requireAdmin`, like the calendar routes, so an Admin and the Superadmin get it and anyone else gets 403.

## Consequences
- The Admin role now means "may change the calendar and read the Game data section". Anything else an Admin should do still needs its own ADR.
- The section shows only what a release already ships, so it gives an Admin nothing they couldn't read from the release's source.
