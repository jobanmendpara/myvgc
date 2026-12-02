# How a calendar change would reach the web app on a User's device

Research for DEV-435 (map DEV-431, an Admin page for the app's calendar). Read from the code at
`origin/main` `b16a942` (2026-12-02). Facts only; the options at the end are not a decision.

"Calendar" here means what ADR 16 ships in `packages/core`: `REGULATIONS`, `DEFAULT_REGULATION`
and `BLANK_TEAM_FIELDS` (`packages/core/src/team.ts`), and `REGULATION_PERIODS`, `SEASONS`,
`regulationOn()`, `currentRegulation()` and `seasonOf()` (`packages/core/src/calendar.ts`).

## Summary

- The web app has **two sources** for the calendar today. Most code reads the copy **bundled at
  build time** from `@myvgc/core/schema`; only the dashboard's filters and one Tournament page
  read the server's copy from `GET /api/calendar` through `useCalendar()`.
- The names list and Pokédex are refetched when their saved **data version** differs from
  `DATA_VERSION`, but `DATA_VERSION` is a **build-time constant compiled into the web bundle**.
  There is no header or endpoint carrying the server's data version. The mechanism detects
  "this device now runs a new build", not "the server's data changed". An Admin's runtime edit
  changes no build, so it cannot trigger it as it stands.
- `/api/calendar`'s answer is already kept on the device: it is a normal query, saved in the
  per-User query cache (IndexedDB, 14 days) and refetched when over an hour old.
- A stale device calendar never makes a **read** fail Zod: the web app doesn't validate
  Tournaments or Teams it reads. It makes **writes** fail the before-saving checks
  (`z.enum(REGULATIONS)`), picks the **wrong default Regulation** silently, and **hides Teams**
  of an unknown Regulation in the Grouped list.

## 1. Where the web app reads the calendar

### From the bundle (`@myvgc/core/schema`)

`@myvgc/core/schema` re-exports `calendar.ts` and `team.ts` (`packages/core/src/schema.ts:7,9`), so
every value below is fixed when the web app is built.

| Where | What it reads | What for |
|---|---|---|
| `apps/web/app/lib/tournament-form.ts:5,13,20` | `regulationOn(today())` | A new Tournament's form starts with the Regulation in force today (`blankTournament`, used by `pages/tournaments/new.vue:20`). |
| `apps/web/app/components/TournamentForm.vue:14,88-96` | `regulationOn(date)` | The Regulation follows the start date until the User picks one (`regulationTouched`). |
| `apps/web/app/components/TournamentForm.vue:9,178` | `REGULATIONS` | The Regulation picker's options. |
| `apps/web/app/lib/outbox-apply.ts:16,212-247` | `regulationOn(startDate)` | `addedTournament()`: how a Tournament created offline shows before the server has it. It is only the blank's default; `withFields(blank, body)` (line 247) overwrites it with the body's Regulation, and the form always sends one (`lib/tournament-form.ts:103`). |
| `apps/web/app/lib/team-form.ts:2,73-75` | `BLANK_TEAM_FIELDS` | A new Team's fields (`newTeamFields`). Its Regulation is `DEFAULT_REGULATION`, a hard-coded `'M-C'` (`packages/core/src/team.ts:8,70-72`), **not** worked out from today's date. |
| `apps/web/app/components/TeamFieldsSection.vue:5,24` | `REGULATIONS` | The Team form's Regulation picker. |
| `apps/web/app/components/DashboardFilters.vue:5,61` | `REGULATIONS` | The dashboard's Regulation filter options (the "(current)" mark comes from the server, below). |
| `apps/web/app/components/TeamRows.vue:2,18` → `packages/core/src/list-style.ts:52-57` | `REGULATIONS` (via `groupTeams`) | The Teams list's Grouped style: one group per Regulation, newest first. |
| `apps/web/app/components/PlayerDetailsForm.vue:10,60-64` | `seasonOf(today())` (→ `SEASONS`) | The Age Division worked out from a Date of Birth for the current Season (ADR 26). |
| `apps/web/app/components/TeamsheetExport.vue:9,77-79` | `seasonOf()`, `teamsheetAgeDivision()` (→ `SEASONS`, `packages/core/src/teamsheet-export.ts:26-33`) | The Teamsheet export's Season and Age Division. Teamsheet export is online-only (ADR 17). |
| `apps/web/app/lib/outbox-apply.ts:26,178` | `tournamentWarnings()` | Uses the Tournament's stored Regulation, not the calendar; listed only because it compares Regulations. |
| `apps/web/app/lib/outbox-writes.ts:457-469,543-547` | the Team's and Tournament's stored Regulations | Offline legality shown for a Tournament's Team. Compares stored values; reads no calendar. |

`outbox-writes.ts` itself imports none of the calendar values; its only Regulation logic is the
comparison above.

### Schemas that embed `z.enum(REGULATIONS)`

| Schema | Defined at | Used by the web app at |
|---|---|---|
| `teamFieldsSchema` → `newTeamSchema`, `teamSchema` | `packages/core/src/team.ts:53-55,84-88,103` | `lib/team-form.ts:141` (`draftErrors`), `components/TeamBuilder.vue:163` |
| `legalityCheckSchema` | `packages/core/src/team.ts:109-110` | not parsed in the web app (server only) |
| `tournamentFields` → `newTournamentSchema`, `tournamentChangesSchema` | `packages/core/src/tournament.ts:76,162,175` | `pages/tournaments/new.vue:31`, `pages/tournaments/[id]/edit.vue:55-56` (via `checkBeforeSaving`, `lib/api.ts:75-82`, and `tournamentChangesFor`, `lib/outbox-writes.ts:419-423`) |
| `dashboardFiltersSchema`, `appliedFiltersSchema` (`z.enum([...REGULATIONS, 'all'])`) | `packages/core/src/dashboard.ts:209,227` | not parsed in the web app; `AppliedFilters` is used as a type, and `outbox-apply.ts:391-392` compares `filters.regulation` as a string |
| Data export rows | `packages/core/src/data-export.ts:55,76` | not parsed in the web app (export and import are online-only, server-side) |

`applyDashboardFilters()` (`dashboard.ts:240-255`, reading `SEASONS` and `currentRegulation`)
runs only on the server (`apps/api/src/routes/filters.ts:16-17`).

The only Zod parse of a **read** in the web app is `statisticsViewSchema.parse`
(`apps/web/app/lib/statistics-fetch.ts:8`), and that schema has no Regulation
(`packages/core/src/statistics.ts:176`). `TournamentView` and `TeamView` arrive with a
TypeScript type only.

### From the server (`GET /api/calendar`)

- The route: `apps/api/src/app.ts:100-110` answers `{ today, currentRegulation, regulations:
  REGULATION_PERIODS, seasons: SEASONS }`, with "today" being the server's day. Its comment
  says the endpoint exists "so [the web app] never has to load `@myvgc/core`".
- The query: `apps/web/app/composables/useCalendar.ts:12-17`, key `['calendar']`,
  `staleTime` one hour.
- Readers: `components/DashboardFilters.vue:17-18` (which Regulation is "(current)") and `:77`
  (the Season options), and `pages/tournaments/[id]/index.vue:15-20` (`today`, falling back to
  the device's `today()`, for `canRefreshSnapshot`).
- `regulations` from this answer is not read anywhere in the web app.

### Server side, for completeness

The API also reads the bundled calendar: `routes/tournaments.ts:16,176` (a created Tournament
with no Regulation gets `regulationOn(startDate)`), `routes/filters.ts:1,16-17`, and the
database enum `regulation = pgEnum('regulation', REGULATIONS)` (`apps/api/src/db/team-schema.ts:1,5`).

## 2. How the names list and Pokédex are cached and refetched

| | Names list | Pokédex | Calendar (today) |
|---|---|---|---|
| Endpoint | `GET /api/names` (`app.ts:114`) | `GET /api/pokedex` (`app.ts:119`) | `GET /api/calendar` (`app.ts:102`) |
| Storage | `localStorage`, key `myvgc-names-v4` (`lib/device-names.ts:11`), same for every User | IndexedDB store `pokedex`, key `POKEDEX_VERSION = '2'` (`lib/device-pokedex.ts:11,17`), same for every User | The per-User saved query cache: IndexedDB store `query-cache`, keyed by user id (`lib/device-cache.ts:34,63-90`) |
| Kept out of the saved query cache | yes (`OWN_COPIES`, `device-cache.ts:98-103`) | yes | no, saved like any query with data |
| Fresh while | saved under this build's `DATA_VERSION` **and** under a day old (`device-copy.ts:26-33`; `device-names.ts:65-68`) | same (`device-pokedex.ts:54-56`) | under an hour old (`useCalendar.ts:16`); after a restore every saved query is marked stale at once (`device-cache.ts:126-133`) |
| On failure | the old copy stays in use (`device-names.ts:51-55`) | the old copy stays in use (`device-pokedex.ts:48-60`) | the query keeps its last data (TanStack default) |
| Expiry | none | none | the whole saved cache is dropped after 14 days unopened (`CACHE_MAX_AGE`, `device-cache.ts:21`) or when `CACHE_VERSION` changes (`:18`) |
| Cleared by | logout and "Clear data on this device" | same (`forgetDevice`, `device-cache.ts:159-163`) | same |

**The data version** (`packages/core/src/data-version.ts`): `DATA_VERSION` (line 41) joins the
pinned `@pkmn/dex` and `@pkmn/mods` versions, read from `packages/core/package.json` at build
time, with a hash of the Balance corrections (lines 33-38). The web app imports it
(`device-copy.ts:1`), stamps it on each copy it saves (`savedNow`, `:18-20`) and treats a copy
saved under any other value as saved "at the start of time", so stale (`countsAsSavedAt`,
`:26-28`). `DATA_VERSION` appears nowhere else in `apps/web/app` or `apps/api/src`: the API sends
no data-version header and has no data-version endpoint.

So the trigger for "fetch again at once" is **a new web build reaching the device**, which
happens only when the service worker's new version activates after the User taps Reload
(ADR 17, Updates). The server's data and the web build's data change together because both come
from the same release.

**Could a calendar ride it?** Not unchanged. Facts that bear on it:

- A calendar edited at runtime changes nothing at build time, so a build constant like
  `DATA_VERSION` can't describe it. A calendar version would have to come **from the server**:
  in a response body (such as `/api/calendar`'s), a header on API responses, or its own endpoint.
- The comparison in `device-copy.ts` is "saved version vs. the version this build knows". For a
  server-side version it would become "saved version vs. the version the server last reported",
  which needs the device to have heard the server first. A header on every `/api/*` answer
  would let any online request report it. Today no middleware sets one (`app.ts`).
- The calendar is the same for every User, like the names list and Pokédex, but today its copy
  sits in the **per-User** query cache, so it is lost on logout and when the 14-day cache expires,
  unlike `OWN_COPIES`.
- `useCalendar()` already refetches every hour when online, and TanStack Query refetches stale
  queries on mount and window focus by default. What it fetches is not yet what most of the app
  reads: the forms, the outbox's blank Tournament, the pickers, `groupTeams` and the Zod schemas
  read the **bundle**.
- `regulationOn()`, `currentRegulation()`, `seasonOf()` and `applyDashboardFilters()` close over
  the module constants (`calendar.ts:63-77`, `dashboard.ts:245-248`); none takes the periods as a
  parameter. The Zod schemas are built at module load with `z.enum(REGULATIONS)`, and `Regulation`
  is a literal union type (`team.ts:6-7`).

## 3. What goes wrong offline when the device's calendar is stale

Assume an Admin has changed the calendar on the server and this device hasn't heard (no signal,
or it runs an old bundle). Today the bundle is the stale copy for everything in the first table.

| Situation | What happens | Where |
|---|---|---|
| A new Regulation's dates were added or moved | A new Tournament's form defaults to the wrong Regulation, and so does changing its start date. The form always sends the Regulation it shows, so the wrong one is queued, sent, accepted and stored; the server's own default (`regulationOn` in `routes/tournaments.ts:176`) never runs for it. Nothing tells the User. | `tournament-form.ts:20`, `TournamentForm.vue:89-96`, `tournament-form.ts:103` |
| A new Team | Starts at `DEFAULT_REGULATION` (`'M-C'`), whatever the date, even with a fresh calendar. | `team-form.ts:73-75`, `team.ts:8,72` |
| The server has a Regulation the device doesn't (say `M-D`), and a Tournament or Team of it is in the cached lists | **Reading works**: nothing validates it. But the pickers have no such option, so the `<select>` shows no choice; the Teams list's Grouped style **drops that Team entirely** (`groupBy` only fills the labels it is given: `list-style.ts:34-39,55-57`); the dashboard's Regulation filter can't show or choose it. | `TeamFieldsSection.vue:24`, `TournamentForm.vue:178`, `DashboardFilters.vue:61` |
| Editing that Tournament or Team on the device | The before-saving check (`z.enum(REGULATIONS)`) rejects the unchanged Regulation as invalid, so the edit can't be kept, online or offline, until the bundle has it. The Tournament edit page sends the whole form, Regulation included, so any edit of such a Tournament fails this way. | `team-form.ts:141`, `TeamBuilder.vue:163`, `edit.vue:55-56`, `lib/api.ts:75-82` |
| The device knows a Regulation the server has removed | The device lets the User pick it and queues it; the server's 400 rejects it on replay; the write stays visible with the message for the User to fix or discard (ADR 17, Outbox). | ADR 17 |
| Seasons changed | The worked-out Age Division in player details (and Teamsheet export, online-only) uses the bundled Season; the dashboard's Season list uses the server's copy, last saved in the query cache. The two can disagree. | `PlayerDetailsForm.vue:60-64`, `DashboardFilters.vue:77` |
| The cached `/api/calendar` answer is old | "(current)" in the dashboard filter and `today` on the Tournament page come from when it was fetched. `today` is the server's day at fetch time, so offline it can be days old; the Tournament page falls back to the device's day only when there is no cached answer at all. | `DashboardFilters.vue:18`, `pages/tournaments/[id]/index.vue:19` |
| A first visit, a logout, or 14 days unopened | No cached `/api/calendar`: the dashboard shows no Seasons and no "(current)" until online. The bundle still answers everything else. | `device-cache.ts:21,159-163` |

The dashboard's offline numbers (`outbox-apply.ts:391-392`) compare the Tournament's stored
Regulation to the server's last applied filter as strings, so they don't depend on the device's
calendar.

## Options the facts open up

Not a decision; each is consistent with the code above.

1. **Read everything from `/api/calendar`, keep the bundle as the fallback.** The endpoint and
   its saved query exist. The calendar functions and schemas would need the periods passed in
   (or built from the fetched calendar), and the readers in the first table moved to
   `useCalendar()`. Offline staleness is then bounded by the last online visit (an hour when
   online), not by the last app update.
2. **Give the calendar its own device copy**, like the names list (`OWN_COPIES`, a store not keyed
   by User), so it survives logout and the 14-day cache expiry, with the bundle (or the last
   copy) as the first-visit fallback.
3. **A server-reported calendar version**: in `/api/calendar`'s answer, or as a header on every
   `/api/*` answer so any online request reveals a change and invalidates `['calendar']`. The
   `device-copy.ts` rule would compare against the last reported version instead of a build
   constant. The data version itself could travel the same way, though today it doesn't need to.
4. **Stop rejecting unknown Regulations on the device.** Make the web app's before-saving checks
   accept any Regulation string (or the fetched list) and leave the final word to the server's
   400, as ADR 17 already does for Team checks. That removes the "can't edit an `M-D` Team"
   failure whatever the device's calendar, and `groupTeams` would need a group for Regulations
   it doesn't list.
5. **Accept staleness for the default only.** A wrong default Regulation is a silent but
   editable choice; the options above differ in how long a device can keep making it. The
   server could also re-derive the Regulation when the client leaves it out (it already can,
   `routes/tournaments.ts:176`), if the web app stopped sending a defaulted one.

These touch other ADRs: ADR 16 ("Users can't edit either list", "a new Regulation needs a
release") and ADR 17 (what is kept on the device and how it is refreshed) would need amending,
and the database's `pgEnum('regulation', REGULATIONS)` (`apps/api/src/db/team-schema.ts:5`) ties
the stored values to the bundled list on the server too.
