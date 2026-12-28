# 52. Item categories are kept by hand in code

Date: 2026-12-28
Status: Accepted (MYVGC-572)

## Context
The Pokédex's Items tab filtered by All, Held items and Mega Stones, though a Mega Stone is a held item too. Pokémon Champions sorts items into eight categories. Neither Showdown nor PokeAPI carries them: only Mega Stones and Berries can be told from the data.

## Decision
- The tab filters by All and Champions' eight item categories, which replaces the "Held items" filter.
- Mega Stones and Berries come from the data. Every other item has a row in a TypeScript list in `packages/core` (`item-categories.ts`).
- A test requires a category for every item, so a Data bump that adds one fails until someone adds its row. It doesn't fall back to Other, which is a category of Champions' own.
- The list is not stored in the database. A fix there would be live without a Release, but every install would need the same fix, and it would need an editor, a Device copy and checks of its own.

## Consequences
- A wrong category is a code change, live with the next Release.
- Unlike a missing Sprite or Item icon (ADR 42), a missing category holds back a Data bump.
- The first rows came from two fan sites that agree with each other, not from an official source. The maintainer confirmed the six rows whose item's effect suggests another category.
