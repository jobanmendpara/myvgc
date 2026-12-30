# 54. Each button has its own shape

Date: 2026-12-29
Status: Accepted (MYVGC-954). Changes the slant rule of ADR 53.

## Context
ADR 53 made every button, badge and toggle a slanted block. On screen, the maintainer wanted to choose the shape control by control.

## Decision
- `Button`, `ChoiceGroup`, the List style control and the theme switch take a `shape`: `slanted` (the default), `unslanted`, `slanted-flat` or `unslanted-flat`. Flat drops a button's solid bottom edge.
- Every ghost button is `unslanted-flat`.
- The List style control and the theme switch in the header are `unslanted`.
- Any other control stays slanted until the maintainer chooses otherwise.

## Consequences
- A new ghost button sets `shape="unslanted-flat"`.
- Slant no longer marks every button, so which controls lean is read from the code.
