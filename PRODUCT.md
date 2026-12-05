# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A competitive Pokémon VGC player who plays Pokémon Champions and keeps a private record of their own season. They open the app at and between events: logging Rounds on a phone at a tournament, reviewing results at a desk afterwards. Nothing is shared between Users.

## Product Purpose

MyVGC is a hub where a player tracks their VGC experience: Tournaments attended, the Teams they brought, the Opponents they played, what those Opponents brought, and notes on all of it. Teams export to the official teamsheet format. The Dashboard is home: it answers "how is my competitive season going?" (confirmed by the maintainer: a season scorecard first).

## Positioning

A personal, offline-tolerant record built around the real Play! Pokémon calendar (Regulations, Seasons, Championship Points, Placements) rather than a generic stats tracker.

## Operating Context

Single-page app (Nuxt, `ssr: false`) over a Hono API, installable as a PWA, usable with no signal. Device settings choose the palette (neutral, pikachu, lapras) and light or dark. The Dashboard is filtered by Regulation, Season, dates, Event tier and setting. Vocabulary comes from `CONTEXT.md` (Team, Pokémon build, Round, never "Match").

## Capabilities and Constraints

- The Dashboard reads `GET /api/dashboard` (`DashboardView`). A front-end-only redesign: no API, core or schema changes.
- Byes count as a win in a Record but not in win rates or head-to-head records.
- The 2026 Season is partial (counts from 8 April 2026) and the page must say so.
- Existing components: shadcn-vue in `app/components/ui`, `Sprite`, `WinRateMeter`, `DashboardFilters`.

## Brand Commitments

Name MyVGC. The three palettes are Device settings and must keep working on every page, so colour comes from theme tokens.

## Product Principles

1. Results first: a player should read their season in one glance.
2. Numbers are never decoration: every figure is traceable to Rounds, Games or Tournaments.
3. Works on a phone between Rounds and at a desk afterwards.
4. Honest about partial or missing data (no Game scores, partial Season).
