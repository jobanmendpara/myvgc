---
name: MyVGC
description: A competitive, broadcast-style design language for tracking Pokémon VGC play, built on shadcn-vue.
colors:
  # The default palette, Red vs blue, in light and dark. The other palettes are in main.css.
  accent-light: 'oklch(0.52 0.2 27)'
  accent-dark: '#f15151'
  second-light: '#2563c9'
  second-dark: '#3b82f6'
  background-light: '#ffffff'
  background-dark: '#18181b'
  header: '#111114'
  # Fixed in every palette.
  error: '#b91c1c'
  win: '#047857'
  tie: '#52525b'
  waiting: '#b45309'
typography:
  body:
    fontFamily: 'Barlow, ui-sans-serif, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 400
  heading:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif"
    fontWeight: 700
    letterSpacing: '0.04em'
  page-title:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif"
    fontSize: '2rem'
    fontWeight: 700
    lineHeight: 1.1
  button:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif"
    fontSize: '1.125rem'
    fontWeight: 700
    letterSpacing: '0.05em'
rounded:
  sm: '2px'
  md: '3px'
  slant: '4px'
  button: '8px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '24px'
components:
  button-primary:
    backgroundColor: '{colors.accent-light}'
    textColor: '#ffffff'
    typography: '{typography.button}'
    rounded: '{rounded.button}'
    height: '44px'
    padding: '0 18px'
  input:
    backgroundColor: '{colors.background-light}'
    typography: '{typography.body}'
    rounded: '{rounded.md}'
    height: '44px'
    padding: '4px 12px'
  card:
    backgroundColor: '{colors.background-light}'
    rounded: '{rounded.md}'
    padding: '16px'
---

# Design System: MyVGC

How MyVGC looks, and why. Read this before any UI work. Product facts are in `PRODUCT.md`, terms in `CONTEXT.md`, and the decision to have a design language of its own is [ADR 53](../../docs/adr/0053-broadcast-design-language.md).

## Keeping this document alive

This document changes as the app does. It describes what ships on `main`.

- **A PR that changes the design changes this file.** That covers a new component or variant, a new token or colour, a changed pattern, and a new or reversed design decision. A decision also gets a row in the [decision log](#decision-log).
- **The maintainer picks the design.** A new look for something is shown as options on real pages (`pnpm preview` and `pnpm screenshots`) before it is built. Don't restyle past what this document says without that pick.
- **The code holds the values.** Tokens and shared classes are in `app/assets/css/main.css`, variants beside their components. If this file and the code disagree, say so to the maintainer and fix whichever is wrong in the same PR.
- **Reversing ADR 53** needs a new ADR. Changing a detail within it needs only this file.

## Overview

**Creative North Star: "The Broadcast".** MyVGC looks like the on-screen graphics of a competitive broadcast: a dark header, condensed capitals, ruled tables, slanted blocks and hard corners. It should convey **speed, intensity and competition**, and match the slant and energy of the app icon.

It is a tool used between Rounds, not a game. A style that feels like a video game menu is wrong here, even when it looks exciting. So is the default web app look the revamp replaced.

### Principles

1. **Data leads.** Pokémon builds, records and Round lists carry the page. Chrome is ruled lines and small labels.
2. **Only buttons have depth.** Everything else is flat, so what can be pressed is obvious.
3. **The slant is the signature.** Buttons, badges, chips and toggles lean unless their `shape` says otherwise (ADR 54). Boxes, fields, tables and text stay upright.
4. **Colour means something.** The accent says "this is yours to press" or "you are here". Red, green and amber are states, never decoration.
5. **Consistent over clever.** One text colour rule per family, one place to mark focus, one mark for the current item.
6. **Phone first, offline.** Big tap targets (44px), and nothing fetched from another site.

## Colour

### Themes

A theme is a palette plus a mode, set as `data-palette` and `data-mode` on `<html>` before first paint (`app/lib/theme.ts`, repeated in `nuxt.config.ts`). `data-mode` is always the resolved light or dark. The default is **Red vs blue** with the system mode, and it comes first in the picker.

- **Neutral, Pikachu and Lapras** set every token by hand.
- **The other palettes** (the app icon's colour schemes) give six colours, and one set of rules in `main.css` derives every token from them. Add a palette this way.
- **The header, and the desktop sidebar, are dark in both modes, on every palette** (`.site-header`, `#111114`), taking the palette's dark accent.

Use the theme variables (`bg-background`, `bg-card`, `text-muted-foreground`, `border-border`, `bg-primary`), so every palette and mode works. A swatch can show a palette that isn't active.

### The accent

The accent is the palette's `--primary`. It marks: the primary button, the bar beside a page title, the "you are here" lines, the selected row and the loading indicator. It is **not** used for selection inside a control (a picker row or a toggle fills with `--foreground`).

The `secondary` button uses the palette's second colour (`--swatch-third`), or neutral grey on a palette without one.

### Fixed colours

These are the same on every palette, so a meaning never changes with the theme. White text on each.

| Meaning              | Colour                                                                                        | Where                                                  |
| -------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Error, loss, illegal | `#b91c1c` (badges, results), `#dc2626` (message cell), `--destructive` (text and field edges) | `Badge`, `RESULT_SLANT`, `.message-cell`, `.field-box` |
| Win, done            | `#047857`                                                                                     | Round results, message cell                            |
| Tie                  | `#52525b`                                                                                     | Round results                                          |
| Waiting              | `#b45309`                                                                                     | Message cell, sync marks                               |
| Move category        | Physical `#c2410c`, Special `#0369a1`, Status `#52525b`                                       | `MoveCategoryBadge`                                    |
| Type chart           | emerald for 2×, red for ½×, black for immune                                                  | `TypeChart`                                            |
| Type colours         | `TYPE_COLOURS` in `app/lib/icons.ts`                                                          | The type picker's chips                                |

**Red only ever means an error or a loss.** The default palette's accent is also red, which is why errors are marked by position and words too (a field's bottom edge and message, a result's word), never by hue alone.

## Typography

**Barlow** for text, **Barlow Condensed** for headings and labels. Both ship with the app (`@fontsource`, Latin and Latin Extended) so they show with no signal. Never load a font from another site.

| Role                                                | Style                                                                | How                      |
| --------------------------------------------------- | -------------------------------------------------------------------- | ------------------------ |
| Headings (`h1` to `h3`)                             | Condensed 700, upright capitals, `0.04em`                            | Base style in `main.css` |
| Page title                                          | `2rem`, with a 5px accent bar on its left                            | `page-title`             |
| Field and figure labels, `dt`, `thead th`, `legend` | Condensed capitals, `0.07em`                                         | `label-caps`             |
| Navigation                                          | Condensed 600 capitals, muted until current, then bold               | `nav-label`              |
| Buttons and the app's name                          | Condensed 700 **italic** capitals                                    | `Button`, `wordmark`     |
| Large figures                                       | Condensed 700, `tabular-nums`                                        | `figure`                 |
| Body                                                | Barlow 400, `0.875rem`; inputs `1rem` on a phone so iOS doesn't zoom |                          |
| Secondary                                           | `0.75rem`, `text-muted-foreground`                                   |                          |

Italic is for buttons and the wordmark only. Numbers that line up use `tabular-nums`. A User's own content, such as an email address, is set in Barlow in its own case, not in capitals.

## Shape, surfaces and depth

- **Corners are all but square:** 3px (`--radius`). Exceptions: the slanted face of a button (8px) and of a chip (4px), and `rounded-full` for dots and swatches.
- **Borders carry the structure.** There are two weights:
  - A thin `--border` line, for cards, list frames and the rules between rows.
  - A strong 1.5px `--foreground` outline, for what stands over or apart from the page: overlays, messages and data panels.
- **Ruled rows** rather than separate tiles. Group headings and panel titles sit on a shaded band (`bg-secondary`).
- **Depth:** buttons have a solid 4px bottom edge. Overlays, open lists and the bars floating over the page (sync bar, toast) cast a soft shadow. Nothing resting on the page has a shadow.
- **No gradients, gloss or glow**, and no Pokémon-branded chrome. Sprites, Item icons and Type icons are the only illustrations.

## Motion

Motion answers an action or shows waiting. There is no shine sweep or decorative animation; the Splash screen's hopping letters are the one flourish.

- A button shifts 3px on hover and presses 4px down onto its edge.
- Skeletons and the three waiting squares pulse.
- Overlays fade, zoom or slide in.
- **Everything stops under `prefers-reduced-motion`** (`motion-reduce:*`). Don't add an animation without this.

## Layout

A centred column, `max-w-7xl` with `p-4` page padding (`max-w-[96rem]` with `p-6` from `xl`), on Tailwind's 4px spacing step.

- **Sidebar, from `xl` (1280px)** (`AppSidebar`), in place of the header: the wordmark and Environment badge, then the main areas with icons under Compete, Review and Reference, then the offline notice, theme picker, Account menu and "Hide labels" at the bottom. The Pokédex's sub pages (Pokémon, Moves, Items, Abilities, Types) fold under it, open when the User arrives there, and carry the current-item mark while they show. The theme picker is one line there, with narrower mode blocks. "Hide labels" collapses it to a 64px rail of icons, a Device setting; there the theme picker opens beside its icon. The Account menu is a row as wide as the sidebar, its icon in line with the theme picker and its arrow at the other end, so a long email is cut short rather than moving either; the arrow points up, and the menu opens above it. Display options sits at the top right of the page. The sync bar and update banner start beside it. It has no New buttons: the Dashboard and each list have those.
- **Dashboard from `xl`:** the Latest Tournament beside four shortcut cards, the filters, the stat tiles in one row, then a main column (the Tournaments table, Win rate by Round, By Team) and a 22rem rail (Most-played Opponents, Best Placements). The table follows the Dashboard's filters, sorts by Date, Tournament or Placement, has its own Event tier toggle and shows 15 rows.
- **Header, below `xl`:** wordmark and app icon, Display options, theme and account. From `md` the main areas are a row of tabs under it. Below `md` they are in the menu drawer, where Settings, Admin and Log out are a row of 44px icons with no visible labels (Log out at the far end), and the header stays stuck to the top, opaque (iOS blurs a translucent one in the Home Screen app).
- **From `lg`,** Tournaments, Teams and Opponents are a list column (320px or 360px) beside a detail pane, each scrolling on its own (`ListDetail`). Below `lg` each is a page of its own. The page in the pane must not remount when the width crosses `lg`.
- **A list's header** (`ListColumn`) is the title on its own line, then a row with the List style control at the left and the list's New button (the `default` variant, labelled "New" at every width) at the right.
- **Settings and Admin** use `SectionMenu`: a side menu from `md`, a row below it.
- **Auth pages** are a centred `max-w-md` column under the same header.
- **Pokémon build cards** sit in `build-card-grid`: up to three columns, each at least `16.25rem`.
- **Bottom of the screen:** the sync bar (above the safe area), and the update banner below everything.

## Components

Base components are shadcn-vue "new-york" (`app/components/ui`), restyled. **A newly added shadcn-vue component is not done until it is restyled to match.** Reuse what's here before adding a class of your own. Icons are Lucide.

### Buttons ("Turbo")

A slanted face on a solid bottom edge, with an upright, italic label (`.btn-face` in `main.css`, variants in `ui/button/index.ts`). Heights: `xs` 28px, `sm` 36px, default 44px, `lg` 54px.

| Variant       | Look                                                                          | Use                                     |
| ------------- | ----------------------------------------------------------------------------- | --------------------------------------- |
| `default`     | Accent face, darker edge                                                      | The page's main action                  |
| `secondary`   | Darkened second palette colour                                                | A second action that still needs weight |
| `outline`     | Card face, 2px border                                                         | Other actions                           |
| `destructive` | Outline with red border and text                                              | Delete                                  |
| `ghost`       | No face until hover. Icon-only sizes are flat and upright, with a square tint | Toolbars, rows, close buttons           |
| `link`        | Underlined accent text, no face                                               | Inline                                  |

A button's `shape` is `slanted` (default), `unslanted`, `slanted-flat` or `unslanted-flat`; flat drops the bottom edge. Every ghost button is `unslanted-flat` (ADR 54).

Don't put a button inside a slanted block, or restyle one per page.

### Text fields ("Boxed")

44px, 3px corners, a thin outline on the card colour (`.field-box`). Label above, in label capitals. **Focus and error both mark the bottom edge** with a 3px underline: foreground for focus, destructive for an error, with the message under the field.

### Pickers ("Solid")

`NativeSelect`, `NamePicker`, `OpponentPicker`, `TypesPicker`. The closed box is a text field. The open list (`.listbox-box`) has a strong outline and ruled rows, and the highlighted row is **inverted**, not accented. An open `NativeSelect` is drawn by the operating system.

A type to pick is one slanted chip filled with its type colour, with white shadowed text; a picked one gets a 3px outline. Don't put a chip inside another box.

### Toggles ("Slant")

`Switch`, checkboxes (`.check-slant`), `ChoiceGroup` and the List style and theme controls (`SLANT_CHOICE` in `app/lib/controls.ts`). Each option is a slanted block, and the picked one fills with the foreground colour. A Display options choice is a card (`.choice-card`) with a 2px foreground outline and a filled corner when picked. Underneath, they are real radios and checkboxes. The List style control and the header's theme switch are `unslanted`. On a phone (below `md`) the theme switch, in the drawer and on the login and sign-up pages, is `unslanted-flat`.

### Navigation ("Red line")

Where you are gets an accent bar: **under** horizontal tabs and Slot strip tiles, **on the left** in the drawer's main areas, side menu, Slot rail and list rows. The drawer's account icons take the bar under them. The current item is bold, and filled (`bg-secondary`) in vertical menus. The name "Red line" is historical: the bar follows the palette.

### Cards ("Ruled")

A thin box, 3px corners, no shadow. The Pokémon build card (`PokemonBuildCard`), the signature component, has the name on a shaded band, then Ability and Stat Alignment, ruled move rows, and six stat boxes under a 2px top rule with condensed figures.

### Lists and rows ("Ruled")

One thin box with ruled rows; group headings are shaded bands. Records are large condensed figures. Round results are slanted blocks that keep the word, so colour isn't the only signal (`RESULT_SLANT`). The selected row is filled with a 4px accent bar on the left. How each List style looks is in `app/lib/list-style-look.ts`: add or change one there.

### Badges and icons ("Slant")

`Badge` is a slanted block in condensed capitals: `default` (accent), `secondary` (shaded), `destructive` (red), `outline`. A read-only labelled type is one **shaded** chip with its Type icon (`TypeIcon labelled`); only the picker's chips are filled with type colour, so text colour stays consistent everywhere else. A legal Team gets no badge.

### Overlays ("Ruled")

`Dialog`, `AlertDialog`, `Sheet`, menus and the Short card (`.overlay-box`): strong outline, title on a shaded band (`overlay-title`), over `bg-black/80` (`bg-black/50` for Display options). Menu rows (`.menu-item`) are 44px, ruled, with the highlighted row inverted.

### Messages ("Ruled")

`Alert`, toast, sync bar, update banner, offline notices (`.message-box`): a strong outline with the icon in a solid cell, coloured by tone (foreground for information, red, amber, green), and a condensed title (`message-title`). Empty states and offline notices (`EmptyState`) have the title on a shaded band.

### Data display ("Ruled")

Stat tiles, panels and tables (`.data-box`, `.data-band`, `.data-table`): strong outline, titles and table headers on a shaded band with a ruled edge, values in `figure`. The win rate meter is a square outlined bar filled with the foreground colour, with the number printed beside it.

### Loading ("Ruled")

A first load shows a skeleton in the shape of what replaces it, so nothing moves when data arrives. Panels keep their outlines and title bands; placeholders are square `Skeleton` blocks that pulse.

- **Which pages:** every page built on TanStack Query (Dashboard, list columns, Statistics, and the detail and editing pages). The Admin page and Pokédex use plain text; a popover, picker or dialog uses a short "Loading…" line.
- **Only the first load.** A page with data keeps it, dimmed, while refetching (`placeholderData: keepPreviousData`). An error or empty result shows its own message.
- **Accessible:** one `sr-only` `role="status"` line per skeleton, the blocks `aria-hidden`, and a `data-testid` on the root.
- **Offline with nothing saved** is not a skeleton, which would never end: `useFirstLoad` gives `waitingOffline`, shown with `OfflineNothingSaved`.
- **Other waiting** (reading a Teamsheet) uses `LoadingSquares` beside words that say what is happening.

### Splash screen

"MyVGC" alone, in condensed italic capitals, its letters hopping in turn (`modules/splash`). On Neutral the whole name is in the accent; on other palettes only the hopping letter is.

## Display options

Device settings the User picks per page. **A change to a page that has them must work in every option.** Names and meanings are in `CONTEXT.md`; sizes are in `app/lib/sprites.ts` and `app/lib/icons.ts`.

| Option                         | Values                                                    |
| ------------------------------ | --------------------------------------------------------- |
| Sprite style                   | Inline, Leading slot, Stacked tiles (largest Sprite 48px) |
| Type icon style                | Compact, Badges, Labelled                                 |
| Move layout                    | One column, Two columns                                   |
| Details style                  | Short card, Full card, Inline                             |
| List style                     | Compact, Detailed, Grouped                                |
| Editor layout (Teams, `lg` up) | Whole form, Slot rail, Slot strip                         |
| Types layout (Pokédex Types)   | Chart, List, Calculator                                   |

## Accessibility

The target is WCAG 2.1 AA.

- **Focus is always visible.** Buttons, badges and toggles: a 3px solid `ring` outline. Rows and text links: a 3px ring at 50% (`focus` in `list-style-look.ts`). Fields: the bottom edge.
- **Never colour alone.** A state also has a word, an icon or a position.
- **44px** for the main tap targets.
- A missing Sprite, Item icon or Type icon leaves a gap of its size, and a type always keeps its name for screen readers.

## Do and don't

- **Do** check a UI change on a phone and at `lg`, in light and dark, on the default palette and at least one other (`pnpm screenshots`, with `--dark`).
- **Do** write UI text in the terms of `CONTEXT.md`: Round, never "Match".
- **Don't** hard-code a colour for a surface, text, border or accent. Only the fixed meanings above have their own.
- **Don't** add rounded pills, soft cards, shadows on resting surfaces or gradients.
- **Don't** slant a field, a panel or running text.
- **Don't** invent a second way to show focus, selection or the current item.

## Decision log

Prototypes and notes for the first round are in `docs/prototypes/` (start at `components.md`). They are throwaway references: where they differ from this file or the code, the later choice holds.

| Date       | Decision                                                                           | Set aside, and why                                                                                         |
| ---------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 2026-12-28 | Buttons: "Turbo", pressable keys with a slant                                      | Soft glow and Sticker; a shine sweep animation (disliked); "Rush" (felt like a game menu, not competitive) |
| 2026-12-29 | Type and surfaces: "Broadcast"                                                     | Red and blue stripes in the header                                                                         |
| 2026-12-29 | Text fields: "Boxed", focus and error on the same edge                             | A left bar for errors (inconsistent with focus)                                                            |
| 2026-12-29 | Pickers "Solid", toggles "Slant", navigation "Red line", badges "Slant"            | Badges filled with type colour (light types needed dark text, so text colour was inconsistent)             |
| 2026-12-29 | Cards, lists, overlays, messages, data and loading: "Ruled"                        | Nameplate, Team sheet, Scoreboard and Slant variants of these                                              |
| 2026-12-29 | Buttons and accent lines follow the chosen palette                                 | A fixed red                                                                                                |
| 2026-12-29 | The type picker's chips are filled with the type colour, with shadowed white text  | Shaded chips that fill with the foreground colour when picked                                              |
| 2026-12-29 | Icon-only ghost buttons are flat                                                   | A slanted face on hover inside rows and tiles                                                              |
| 2026-12-29 | Each button has its own `shape`; ghost buttons, List style and theme are unslanted | One app-wide unslanted style                                                                               |
| 2026-12-30 | On a phone the theme switch is `unslanted-flat`                                    | The slanted blocks it had in the drawer and on the login page                                              |
| 2026-12-30 | The drawer's account actions are a row of icons                                    | Labelled rows, as the main areas are                                                                       |
| 2026-12-30 | A list's New or Add button sits on a row below the title, with the List style      | Beside the title, where it wrapped or not depending on the title's length and the List style               |
| 2026-12-31 | From `xl`, a sidebar replaces the header and the Dashboard has a desktop layout    | The header and one centred column at every width; New buttons in the sidebar                               |
