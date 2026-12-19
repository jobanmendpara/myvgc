# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: competitive Pokémon VGC players who play Pokémon Champions. They use the app on a phone at a Tournament, between Rounds, often in a venue with little or no signal, and on a desktop at home, where they build Teams and review Opponents. (README; ADR 17; maintainer, 2026-12-10.)

Secondary: the Admin and the Superadmin of a self-hosted install. The first account on an install becomes an Admin and edits the calendar of Regulations and Seasons; the Superadmin grants and revokes the Admin role. (README; `CONTEXT.md`; ADR 38.)

## Product Purpose

MyVGC is a hub where a player tracks their VGC experience in Pokémon Champions: the Tournaments they played, the Teams they brought, who they faced and what those Opponents brought, with notes on all of it. Teams can be exported to the official VGC Teamsheet format. (README; `CONTEXT.md`.)

It records play inside Tournaments only. Ladder and practice games are not tracked. (`CONTEXT.md`.)

## Positioning

A private, per-User tracker for Champions only. Each User has a private space and nothing is shared between Users. It is free and self-hostable under AGPL-3.0, with a paid hosted service planned (not yet available), and it works offline at venues through a queue of pending writes. (README; ADR 1; ADR 2; ADR 12; ADR 17; maintainer, 2026-12-10.)

## Operating Context

- **Tournaments.** The User logs a Round, with its Games, between Rounds at an event. The Tournament often isn't in the app yet, so creating a Tournament must work offline too. (ADR 17.)
- **Input from outside.** Teams come in as Pokémon Showdown pastes, or are read from Teamsheet PDFs or Replica Team screenshots, then reviewed by the User before saving. (`CONTEXT.md`; ADR 24.)
- **Teamsheets.** The app generates the official Play! Pokémon Teamsheet as an editable PDF, and reads an uploaded one into a Team to review, never keeping the file. (`CONTEXT.md`; ADR 6; ADR 25; ADR 27.)
- **Devices.** The installed Home Screen app on iPhone is the place to log offline. It needs one launch with a connection first. (ADR 17.)
- **Self-hosting.** Runs from Docker Compose: the app plus Postgres. (README; ADR 2; ADR 8.)

## Capabilities and Constraints

- **Offline.** Saves queue in an outbox and send later. Cached pages, list search, the Pokédex and Type matchups work without a signal. Sign-up, login, reading a Team from files, paste import, Teamsheet export and the Data export stay online-only. (ADR 17.)
- **Display options.** The User picks, per page and per device, a Sprite style, Type icon style, Move layout and Details style, plus a List style per list, an Editor layout on Teams and a Types layout on the Pokédex's Types page. Work on these pages has to hold up in every option. (`CONTEXT.md`.)
- **Themes.** Light and dark are both supported; the theme is a Device setting. (`CONTEXT.md`.)
- **Decoration may fail.** A missing Sprite or Item icon leaves a gap of its size and the name still shows. A Type icon always carries the type's name. (`CONTEXT.md`.)
- **Warn, don't block.** An illegal Team can still be saved; MyVGC warns. (`CONTEXT.md`; ADR 18.)
- **Glossary.** UI text uses the terms in `CONTEXT.md`: Round, never "Match"; Pokémon build; Team; Stat Alignment, not nature; Reading a Team, not importing. (`CONTEXT.md`; `CLAUDE.md`.)
- **Single-page app.** Nuxt runs with `ssr: false`; all API code lives in Hono. (ADR 11; `CLAUDE.md`.)

## Brand Commitments

- The name is "MyVGC".
- Not affiliated with Nintendo, Creatures, GAME FREAK or The Pokémon Company. Pokémon and Pokémon images are © those owners. (README.)
- Sprites, Item icons and Type icons come from PokeAPI and are not covered by the AGPL. (README; ADR 29; ADR 32.)

## Evidence on Hand

- `README.md`, `CONTEXT.md`, `docs/adr/`, `docs/roadmap.md`, `docs/risks.md`.
- The owner's own experience of venues without signal is the stated basis for offline support. It is not measured data. (ADR 17.)
- There are no testimonials, customer quotes, usage numbers or benchmarks. Do not invent any.

## Product Principles

1. **Phone first, at the event.** Logging a Round between Rounds must be quick and must not need a signal. (ADR 17.)
2. **Private by default.** Everything belongs to one User. Nothing is shared or public. (`CONTEXT.md`.)
3. **Never lose a User's entry.** A change is in the outbox before it shows as saved, and nothing is dropped silently. (ADR 17.)
4. **Say what is known, and no more.** Opponents' Teams are often partly known, and Teams for Regulations MyVGC has no rules for are "unchecked", neither legal nor illegal. (`CONTEXT.md`.)
5. **The User chooses how dense it is.** Display options let each page show more or less, so the data stays the same and only the presentation changes. (`CONTEXT.md`.)

## Accessibility & Inclusion

- Target: WCAG 2.1 AA. (Maintainer, 2026-12-10.)
- The Splash screen holds still when the device prefers reduced motion. (`CONTEXT.md`.)
- Type icons always have the type's name for screen readers and as a tooltip. (`CONTEXT.md`.)
