# 39. The calendar lives in the database

Date: 2026-12-02
Status: Accepted (DEV-442; decided in DEV-432, DEV-433 and DEV-440). Supersedes ADR 16. Updates ADR 23.

## Context
ADR 16 shipped Seasons and Regulation dates as constants in `packages/core`, so a new Regulation or a moved date needed a release, and a self-hoster got it only by upgrading. Regulations change every one to three months, and the dates sometimes move after they are announced. The map DEV-441 gives each install an Admin who can edit its calendar. For that, the calendar has to be data the install owns, not code.

## Decision
- **Two tables hold the calendar**: `regulation (name text pk, start date, end date null)` and `season (id text pk, name text, start date, end date null, partial boolean)`. A Regulation's key is its name, such as `M-C`, which Teams, Tournaments, Team snapshots and Data exports already store. A Season's id is the year it ends. Both are read ordered by `start`; an open `end` means "until the next one starts".
- **Teams and Tournaments reference the calendar.** `team.regulation`, `tournament.regulation` and `tournament.team_regulation` are `text` with a foreign key to `regulation(name)`, `ON DELETE RESTRICT ON UPDATE CASCADE`. A rename carries over to every record; a Regulation still in use can't be deleted. The `regulation` enum type is gone.
- **Releases only fill blanks.** Migration `0020_calendar` seeds M-A to M-D and the 2026 and 2027 Seasons. A later release that knows new calendar facts ships a hand-written data migration of the same shape: `INSERT … ON CONFLICT DO NOTHING`, and an `end` set only where it is still null. It never overwrites an Admin's value, and a shipped entry the Admin deleted stays deleted, since migrations run once.
- **Core takes a `Calendar` value.** `regulationOn`, `currentRegulation`, `seasonOf`, the dashboard's Seasons and filters, Teamsheet Age Divisions, the Opponent's Age Division offer and the Grouped List style's Regulation order all take `{ regulations, seasons }` as an argument, like today's date. `Regulation` is a `string`. Schemas check only a Regulation name's shape.
- **The API loads the calendar per request.** A middleware gives each request a lazy, memoized `c.var.calendar()`: two small selects the first time a route asks, and no cache between requests, so an edit shows on the next request and containers running side by side during a deploy can't disagree. `/api/calendar` reads it.
- **A write naming a Regulation the calendar lacks gets a 400**, checked against the loaded calendar; the foreign key is the final check.
- **Rules stay in code, keyed by name.** `REGULATION_MODS` maps a name to its Showdown mod. A name it doesn't have, such as a Regulation an Admin added before a release maps it, has no rules, so its Teams show "Not checked".
- **Updates ADR 23: a Data export naming a Regulation this install's calendar lacks is refused whole.** The file carries no dates and only an Admin edits the calendar, so nothing is skipped, mapped to another Regulation or created. The reply leads with one summary naming each missing Regulation and how many records use it, such as "This file uses Regulation M-D, which this install's calendar doesn't have (3 Teams, 2 Tournaments). Ask this install's Admin to add it, then import again.", before any other problem, and the list of records follows. A name this install's Admin has since renamed is refused the same way. The export format and its version don't change.

## Consequences
- A new Regulation's dates no longer need a release: an Admin adds them, or a release's fill-blanks migration does. Only mapping a Regulation to its mod needs code (`docs/wiki/adding-a-regulation.md`).
- Each install can have different Regulations, so moving data between installs can fail until the receiving Admin adds the missing Regulation.
- Until the web app reads the calendar only from `/api/calendar`, it uses `BUNDLED_CALENDAR`, the calendar this release was built with, for its pickers and offline defaults. The API and the seed migration never read it.
- The migration is safe under ADR 35: changing the enum to text widens the columns, the previous release only writes Regulations the seed holds, and Drizzle never names the enum type in its queries.
