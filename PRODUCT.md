# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Competitive Pokémon VGC players in **Pokémon Champions**, at every level from Local Tournaments to Regionals, Internationals and Worlds. The same person uses MyVGC in two situations:

- **At an event, on a phone**, between pairings: logging a Round, its Games, its Opponent and what they brought, in a few taps and often with little time or signal.
- **Preparing or reviewing, on desktop**: building and editing Teams, reading back Opponents and their Teams, looking at Statistics, exporting a Teamsheet before a Tournament.

Each User has a private space. Opponents are records the User keeps, not Users. Admins and the Superadmin look after an install's calendar; they are operators, not the audience the product is designed for.

## Product Purpose

MyVGC is where a player keeps their whole competitive record: the Tournaments they played, the Teams they brought, every Round and Game, who they faced and what those Opponents brought, with notes on all of it. From that record it gives back what a player needs before and during events: Teams ready to export as the official Teamsheet, an Opponent's history at a glance, and Statistics on how they actually play.

Success: logging a Round at an event is quicker than a notes app, and the record pays off later, when the player prepares for a Tournament or scouts an Opponent.

## Positioning

- **One private, linked record.** Tournaments, Rounds, Games, Teams, Team snapshots, Opponents and their Teams connect to one another. Spreadsheets, notes apps, Pokepaste and Limitless each hold only one piece. Nothing is shared between Users.
- **Built for Champions only.** It follows Champions' rules and terms (Stat Points, Stat Alignment, Regulations, legality warnings, Replica Team IDs), not generic Showdown formats (ADR 12).
- **Statistics from the player's own games.** Records against each species, Lead pairs, single Leads, Brought Pokémon and bring rates are all worked out from what the User logged.
- **Open and self-hostable.** One AGPL-3.0 codebase serves both the paid hosted service and free self-hosted installs, with no paid-only features. A User's data can move between installs in either direction (ADR 1, 2, 23).

## Operating Context

- Players log at real events: Swiss Rounds, then Top cut, best of 1 or best of 3, with open teamsheets. The app must tolerate bad venue connectivity (ADR 17, offline-tolerant PWA).
- Teams arrive as Champions Showdown pastes, official Teamsheet PDFs, or screenshots of a Replica Team, which are read into a draft for review (ADR 24). Teams leave as the official Play! Pokémon Teamsheet PDF, with editable fields.
- The Pokémon data comes from Showdown at a settled commit, with Balance corrections and Regulation corrections layered on top. Balance patches and new Regulations reach Users through data bumps.
- Self-hosters run it with Docker Compose, with Postgres alongside.

## Capabilities and Constraints

- **Glossary is binding.** UI text uses the terms in `CONTEXT.md`: Team, Pokémon build, Round (never "Match"), Opponent, Stat Alignment (not Nature), Reading a Team (not importing), and so on.
- **Phone first**, but Team building and review must also work well on desktop.
- **English only for now.**
- **Warn, don't block.** An illegal Team can still be saved. Only the User's own Teams are judged for legality, never an Opponent's.
- **Records are worked out, not typed.** A Tournament's Record, Stat values and Statistics are calculated. Placement and Championship Points are entered by hand.
- **Partial knowledge is normal.** An Opponent's Team may hold anything from one to six species, and every field of a Game is optional.
- **Users choose how pages look** through Display options (Sprite style, Type icon style, Move layout, Details style, Editor layout, Types layout) and List styles. These are part of the product.
- **Sprites and Item icons are decoration:** a missing one leaves a gap of its size and the name always shows. **Type icons carry information**, so they always have an accessible name.
- Hosted-only concerns (billing, plans, usage limits) are undecided and wait until after the self-hosted release.

## Brand Commitments

- Name: **MyVGC**. No logo, palette or visual identity is committed yet beyond the incumbent app icons.
- Voice: plain, exact and terse, like the glossary. Domain terms are used precisely and consistently.
- Required notice: Pokémon and Pokémon images are © Nintendo, Creatures, GAME FREAK and The Pokémon Company, and MyVGC is not affiliated with them. Sprites, Item icons and Type icons come from PokeAPI and are outside the AGPL (see the `NOTICE` in each folder under `apps/web/public/`). Never imply an official or endorsed product.

## Evidence on Hand

- Real game data: every species, form, move, item and ability in Champions, in `packages/core/data/showdown/`, and Sprites, Item icons and Type icons in `apps/web/public/`.
- Reading fixtures (real Teamsheets and Replica Team screenshots) in `apps/api/test/reading-fixtures`.
- No user counts, testimonials, press, pricing or hosted-service details exist yet. Never fabricate them.

## Product Principles

1. **Seconds at the venue.** Anything done at an event is designed for a phone, one hand and a short gap between Rounds.
2. **The record is the product.** Every screen adds to or draws on the one linked history. Prefer linking to it over duplicating.
3. **Champions, exactly.** Follow the game's real rules and names. Precision beats generality.
4. **The player's data, the player's choice.** Private by default, exportable, and the same on hosted and self-hosted installs.
5. **Inform, don't police.** Warn about illegal Teams and uncountable Games, and let the player decide.

## Accessibility & Inclusion

No formal standard is set yet (open decision). Established so far: Type icons always have an accessible name and a tooltip, decoration never replaces text, and every phone flow must stay usable at event conditions (one hand, poor signal, bright light). The light and dark themes are a Device setting.
