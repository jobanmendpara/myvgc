---
name: MyVGC
description: A calm, bordered notebook for logging Pokémon VGC Rounds between Rounds, built on shadcn-vue.
colors:
  neutral-light-background: 'oklch(1 0 0)'
  neutral-light-foreground: 'oklch(0.145 0 0)'
  neutral-light-primary: 'oklch(0.205 0 0)'
  neutral-light-muted: 'oklch(0.97 0 0)'
  neutral-light-muted-foreground: 'oklch(0.556 0 0)'
  neutral-light-border: 'oklch(0.922 0 0)'
  neutral-light-ring: 'oklch(0.708 0 0)'
  neutral-dark-background: 'oklch(0.145 0 0)'
  neutral-dark-foreground: 'oklch(0.985 0 0)'
  neutral-dark-card: 'oklch(0.205 0 0)'
  neutral-dark-primary: 'oklch(0.922 0 0)'
  neutral-dark-muted: 'oklch(0.269 0 0)'
  neutral-dark-muted-foreground: 'oklch(0.708 0 0)'
  neutral-dark-border: 'oklch(1 0 0 / 10%)'
  destructive-light: 'oklch(0.577 0.245 27.325)'
  destructive-dark: 'oklch(0.704 0.191 22.216)'
  pikachu-light-primary: 'oklch(0.85 0.17 90)'
  pikachu-dark-primary: 'oklch(0.82 0.16 90)'
  lapras-light-primary: 'oklch(0.5 0.12 225)'
  lapras-dark-primary: 'oklch(0.76 0.11 215)'
typography:
  splash:
    fontFamily: 'system sans-serif stack'
    fontSize: 'clamp(2rem, 8vw, 2.75rem)'
    fontWeight: 600
    lineHeight: 1
    letterSpacing: '-0.02em'
  brand:
    fontFamily: 'system sans-serif stack'
    fontSize: '1.125rem'
    fontWeight: 600
  body:
    fontFamily: 'system sans-serif stack'
    fontSize: '0.875rem'
    fontWeight: 400
  label:
    fontFamily: 'system sans-serif stack'
    fontSize: '0.875rem'
    fontWeight: 500
  caption:
    fontFamily: 'system sans-serif stack'
    fontSize: '0.75rem'
    fontWeight: 400
  overline:
    fontFamily: 'system sans-serif stack'
    fontSize: '0.75rem'
    fontWeight: 500
    letterSpacing: '0.025em'
rounded:
  sm: '6px'
  md: '8px'
  lg: '10px'
  xl: '14px'
  full: '9999px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '24px'
components:
  button-primary:
    backgroundColor: '{colors.neutral-light-primary}'
    textColor: '{colors.neutral-light-background}'
    typography: '{typography.label}'
    rounded: '{rounded.md}'
    height: '36px'
    padding: '8px 16px'
  button-outline:
    backgroundColor: '{colors.neutral-light-background}'
    textColor: '{colors.neutral-light-foreground}'
    typography: '{typography.label}'
    rounded: '{rounded.md}'
    height: '36px'
    padding: '8px 16px'
  input:
    backgroundColor: '{colors.neutral-light-background}'
    textColor: '{colors.neutral-light-foreground}'
    typography: '{typography.body}'
    rounded: '{rounded.md}'
    height: '36px'
    padding: '4px 12px'
  badge:
    backgroundColor: '{colors.neutral-light-primary}'
    textColor: '{colors.neutral-light-background}'
    typography: '{typography.caption}'
    rounded: '{rounded.full}'
    padding: '2px 8px'
  card:
    backgroundColor: '{colors.neutral-light-background}'
    textColor: '{colors.neutral-light-foreground}'
    rounded: '{rounded.lg}'
    padding: '16px'
---

# Design System: MyVGC

Documented from `apps/web` at commit `fbf05cc`. Product facts live in `PRODUCT.md`; this file records only how the shipped app looks.

## Overview

**Creative North Star: "The Event Notebook"**

MyVGC looks like a quiet, ruled notebook that a player opens between Rounds. Surfaces are flat and bordered, text is the system sans-serif at small sizes, and colour does little more than mark the current page, the primary action and the state of a change. The data leads: Pokémon build cards, Records and Round lists carry the page, and the chrome stays out of the way. It is the stock shadcn-vue "new-york" system on Tailwind CSS 4, themed through CSS variables, with no custom font and no bespoke component library.

The voice is utilitarian and calm. Playfulness is kept to a few deliberate places: the Sprites and Type icons, the Pikachu and Lapras palettes, and the hopping letters of the Splash screen. Nothing else in the interface is decorative.

It is not a game UI: there is no Pokémon-branded chrome, no gradient and no glossy surface. The Sprites and Type icons are the only illustrative elements. It is not a marketing site either: there is no hero section, large illustration or decorative motion outside the Splash screen.

**Key Characteristics:**

- Flat surfaces separated by 1px borders; shadows are rare and small.
- System sans-serif throughout, mostly `0.875rem`, with `0.75rem` for secondary text.
- Three palettes (Neutral, Pikachu, Lapras), each in light and dark, switched by two attributes on `<html>`.
- Every page can be restyled by the User through Display options, so layouts hold up in each option.
- Phone first: a single column with a bottom bar and sheets on a phone; a list and detail split from 1024px.

## Colors

A neutral greyscale base with two optional tinted palettes. Colour is a signal, not decoration.

The theme is a palette plus a mode. `data-palette` (`neutral`, `pikachu` or `lapras`) and `data-mode` (`light` or `dark`, already resolved from System) are set on `<html>` before first paint, and every colour below is a CSS variable (`--background`, `--primary`, and so on) defined in `app/assets/css/main.css`. A swatch can show a palette that is not active, because the palette rules apply to any element carrying both attributes.

### Primary

- **Ink** (`oklch(0.205 0 0)` light, `oklch(0.922 0 0)` dark): the Neutral palette's primary. Default buttons, the current-page underline, the win-rate bar and the selected row accent.
- **Pikachu yellow** (`oklch(0.85 0.17 90)` light, `oklch(0.82 0.16 90)` dark): the Pikachu palette's primary, with dark warm-brown text on it.
- **Lapras blue** (`oklch(0.5 0.12 225)` light, `oklch(0.76 0.11 215)` dark): the Lapras palette's primary, with near-white text on it in light mode.

### Neutral

- **Paper** (`oklch(1 0 0)` light, `oklch(0.145 0 0)` dark): the page background. Cards and popovers use the same white in light and a lifted `oklch(0.205 0 0)` in dark.
- **Ink text** (`oklch(0.145 0 0)` light, `oklch(0.985 0 0)` dark): body text.
- **Quiet fill** (`oklch(0.97 0 0)` light, `oklch(0.269 0 0)` dark): `muted`, `secondary` and `accent` share it. Hover rows, move chips, stat boxes and the Labelled type pill.
- **Quiet text** (`oklch(0.556 0 0)` light, `oklch(0.708 0 0)` dark): `muted-foreground`, for labels, captions and inactive navigation.
- **Hairline** (`oklch(0.922 0 0)` light, `oklch(1 0 0 / 10%)` dark): borders and dividers. Dark inputs use 15% white.
- **Focus ring** (`oklch(0.708 0 0)` light, `oklch(0.556 0 0)` dark): drawn at 50% as a 3px ring.

The Pikachu and Lapras palettes tint every neutral toward their hue (warm for Pikachu, cool for Lapras) and give `accent` a visible tint, so hover and selected rows pick up the palette.

### Status and meaning

- **Destructive red** (`oklch(0.577 0.245 27.325)` light, `oklch(0.704 0.191 22.216)` dark): errors, delete actions, invalid fields and the illegal-Team dot. The same in every palette.
- **Fixed Tailwind colours for meaning.** A few components use Tailwind's own palette instead of the theme variables, so a meaning reads the same in every palette: the type chart's cells (emerald for 2×, red for ½×, black for immune, white text on each, with a faint ring in dark mode), the Move category badge (orange Physical, sky Special, zinc Status, each with a dark-mode pair), and the unsent-changes bar (emerald when sent, red when refused, amber while waiting).

### Named Rules

**The Signal Rule.** Colour marks one of three things: the current page, the primary action, or the state of a change. Do not use a palette colour as decoration.

**The Palette Rule.** Use the theme variables for surfaces, text, borders and the primary action, so all three palettes and both modes work. Fixed Tailwind colours are only for a meaning that must not change with the palette (the list above), and each one needs a dark-mode pair. The other exceptions are `text-white` on a destructive fill and the black overlay and chip tints (`bg-black/80`, `bg-black/50`, `bg-black/10`).

## Typography

**Font:** the Tailwind default system sans-serif stack. No web font is loaded, which keeps the app fast and works offline.

The scale is small and tight because the screens are dense with data. Headings are barely larger than body text; weight, not size, does most of the work.

### Hierarchy

- **Splash** (600, `clamp(2rem, 8vw, 2.75rem)`, line-height 1, tracking `-0.02em`): the "MyVGC" name on the Splash screen only.
- **Brand** (600, `1.125rem`): "MyVGC" in the header.
- **Body** (400, `0.875rem`): most text, including inputs on `md` and up. Inputs are `1rem` on a phone, so iOS does not zoom.
- **Label** (500, `0.875rem`): buttons, navigation links, form labels.
- **Caption** (400, `0.75rem`): counts, secondary lines, move power and accuracy. Numbers use `tabular-nums`.
- **Overline** (500, `0.75rem`, tracking `0.025em`, uppercase): the "Stats" heading on a Pokémon build card.

**The Tabular Rule.** Numbers that line up (records, stat values, power and accuracy, percentages) use `tabular-nums`.

## Layout

A centred column with a `max-w-7xl` (80rem) container and `1rem` (`p-4`) page padding. The header holds the brand (the app icon, `public/favicon.svg`, at 24px with `22%` corners, left of "MyVGC") and the Display options and account buttons, and the main navigation sits under it in a horizontally scrolling row.

- **Breakpoints** are Tailwind's defaults. `lg` (1024px) is the one that changes the layout: Tournaments, Teams and Opponents become a list column (320 to 360px wide) beside a detail pane, each scrolling on its own. Below it, each is a full page.
- **Spacing** follows Tailwind's 4px step. Cards use `p-4` and `gap-3`; rows use `gap-1.5` to `gap-3`; list rows use `py-2` to `py-3`.
- **Pokémon build cards** sit in `build-card-grid`: as many columns as fit, up to three, each at least `16.25rem` wide, so six stat boxes hold a label and a Stat Alignment mark on one line.
- **Phone details.** A bar for unsent changes sits at the bottom of the screen (`max-w-md`, above the safe area), and a full-width update banner in the primary colour sits at the very bottom. Phones edit a Pokémon build in a full-screen sheet.
- **Auth pages** use a separate centred `max-w-md` layout with the same header.

## Elevation & Depth

Flat, with tonal layering and borders. Depth is shown by a border, not a shadow.

### Shadow Vocabulary

- **`shadow-xs`** (Tailwind's smallest): outline buttons and inputs.
- **`shadow-sm`**: the selected row in the Detailed List style, together with a 1px primary ring.
- **`shadow-lg`**: floating layers only: dialogs, sheets, and the unsent-changes bar.
- **Overlay:** `bg-black/80` behind dialogs and sheets.
- **Sprite outline (dark mode only):** a 0.5px light `drop-shadow` follows a Sprite's shape so dark Sprites stand out from near-black.

**The Flat Rule.** A resting surface has a border and no shadow. Only something that floats above the page gets one.

## Shapes

Gently rounded. The base radius is `0.625rem` (10px), and the scale derives from it: `sm` 6px, `md` 8px, `lg` 10px, `xl` 14px.

- **Buttons, inputs, move chips and stat boxes:** `md` (8px) or smaller.
- **Cards, dialogs and the grouped list frame:** `lg` (10px).
- **The unsent-changes bar:** `xl` (14px).
- **Badges, the Labelled type pill, the Sprite gap and the win-rate bar:** fully round.
- **Type icons:** `22%` of their width, like an app icon.
- **Borders** are 1px in the hairline colour. The only thick borders are the 2px underline under the current main-navigation link and the 4px left edge on the current Compact list row.

## Components

The base components are shadcn-vue "new-york" (`app/components/ui`): alert, alert-dialog, badge, button, card, dialog, input, label, native-select, sheet, skeleton, switch, textarea. Icons are Lucide.

### Buttons

Quiet and compact. A `36px` tall pill-less rectangle (`md` radius) with `0.875rem` medium text. Variants: **default** (primary fill), **destructive**, **outline** (border, `shadow-xs`, background colour), **secondary**, **ghost** (hover fill only) and **link**. Sizes: `xs` 24px, `sm` 32px, `default` 36px, `lg` 40px, and square icon buttons. Hover lowers the fill to 90%; focus shows a 3px ring at 50%; disabled drops to 50% opacity. An invalid field gets a destructive border and a 20% destructive ring.

### Inputs

A `36px` field with a hairline border, `md` radius, `shadow-xs` and a transparent fill that is tinted `input/30` in dark mode. Focus swaps the border to the ring colour and adds the 3px ring. Placeholder text uses the quiet text colour.

### Badges and pills

Fully round, `0.75rem` medium text with `px-2 py-0.5`. Variants: default, secondary, destructive, outline. The Move category badge and the Labelled type pill follow the same shape on the `muted` fill.

### Cards

A `1px` hairline border, `lg` radius and `p-4`, with `gap-3` inside. The Pokémon build card is the signature component (below).

### Navigation

The main navigation is a row of links under the header: quiet text that turns to full-strength text on hover, with a 2px primary underline under the current page. It scrolls sideways when it doesn't fit. In list columns the current row is marked by its style: a 4px primary left edge (Compact), a primary ring with `shadow-sm` (Detailed) or a `primary/10` fill (Grouped).

### Dialogs and sheets

Dialogs are centred, `max-w-lg`, `lg` radius, `p-6`, with `shadow-lg` over a black 80% overlay. Sheets slide in from a side (`max-w-sm` on the right) or from the bottom. Both animate in and out with the `tw-animate-css` utilities.

### Signature component: Pokémon build card

An `article` with a border, `lg` radius and `p-4`. It shows the species (with its Sprite), its types, then Ability and Stat Alignment as a two-column definition list, then the moves, then six stat boxes with Stat values. Held item, Item icon and a short description sit beside or under the name. The Display options below decide how each part is drawn.

### Display options styles

Each is a Device setting chosen per page from the Display options dialog. The sizes below are the code's constants in `app/lib/sprites.ts` and `app/lib/icons.ts`.

- **Sprite style.** **Inline**: a small Sprite before the name (32px on a build card, 16 to 24px in rows). **Leading slot**: a larger Sprite in a slot to the left (48px on a build card, 24 to 28px in team rows). **Stacked tiles**: a tile with the Sprite over the name (48px on a build card, 32 to 48px elsewhere). The largest Sprite is 48px. A missing Sprite leaves a faint dashed circle of the same size.
- **Type icon style.** **Compact**: 20px icons in a row, 16px for a move's. **Badges**: larger icons in a column (24px), with each move's 20px icon on the edge of its row; over a Stacked tile's Sprite they shrink to 18px. **Labelled**: an 18px icon with the type's name in a pill, and 18px for a move's. Item icons are 16px, or 20px in Badges and Labelled. A missing Type icon leaves a dashed rounded square that still names the type.
- **Move layout.** **One column**: moves in one column with power and accuracy (such as 100/85) at the right. **Two columns**: a two-column grid with power and accuracy under each name.
- **Details style.** **Short card**: a small popover card on hover, or on a tap on a phone. **Full card**: every detail, with names linking to their Pokédex entries, in a sheet on a phone. **Inline**: one Details button per build card that opens a `muted/50` panel inside the card.
- **List style.** **Compact**: one line per row, in a bordered list on a phone. **Detailed**: bordered cards, one column on a phone and two from `md`. **Grouped**: rows under headings with `divide-y`.
- **Types layout** (Pokédex Types page). **Chart**: a picker above the full type chart (a bordered table with sticky headers and Type icons). **List**: a row per type. **Calculator**: the picker first and the chart on request.
- **Editor layout** (Teams, at `lg` and up). **Whole form**, **Slot rail** (a narrow column of slots) or **Slot strip** (slots in a row across the top).

### Loading states

A page whose data is still pending the first time shows **skeletons**, not the word "Loading…". They are the shadcn-vue `Skeleton` (`app/components/ui/skeleton`): a `bg-muted` block with `rounded-md`, pulsing, and still under reduced motion (`motion-reduce:animate-none`). No other fill or colour.

- **Which get one.** Every page built on TanStack Query: the Dashboard, the list column of Tournaments, Teams and Opponents (`ListColumn`), Statistics, and the detail and editing pages of a Tournament, Round, Team and Opponent, with New Tournament and Log a Round. Each page's skeleton is its own component in `app/components`, such as `TournamentSkeleton`; a form's skeleton (`TournamentFormSkeleton`, `RoundFormSkeleton`) serves both its new and edit pages. The Admin page and the Pokédex stay as plain text; a popover, picker or dialog keeps a short "Loading…" line of its own.
- **Shape.** Each skeleton is the size of what replaces it, so nothing moves when the data arrives: the Dashboard's six tiles and two section cards, with a card in the Latest Tournament slot above the filters when a Dashboard or started Tournaments saved on the device say one is coming (with nothing saved, no slot, so a User without one sees nothing move); a list's five bordered rows. A block of text is a bar one line tall, with a `my-*` margin so it fills its line box.
- **Only the first load.** A page that already has data keeps it, dimmed, while it refetches (`placeholderData: keepPreviousData`); an error or an empty result shows its own Alert or Card, never a skeleton.
- **Spoken, not drawn.** The skeleton has one `role="status"` line in `sr-only` ("Loading the dashboard"); the blocks are `aria-hidden`. Its root has a `data-testid` such as `dashboard-skeleton` for the smoke test. `pnpm screenshots` waits for the network to go idle, so it never shows one; the smoke test holds the request instead.
- **With no signal.** A first load that is paused because the device is offline is not a skeleton, which would never end. The page says what is missing, such as "Offline, nothing saved yet". `useFirstLoad(query)` gives a page both states, `loading` for the skeleton and `waitingOffline` for `OfflineNothingSaved`, the card that says it. New Tournament is the exception: it needs its list only for the Entry fee's currency, so with no signal its form opens at once, without one.
- **`NuxtLoadingIndicator` stays.** The route guard waits for the session before a page renders, and the bar covers that wait, before any page exists to hold a skeleton. Reconsider it once every page has its skeleton.

### Splash screen

The "MyVGC" name alone on the page background, shown once per page load. Its letters hop in turn with a short stagger. On Neutral the whole name is in the accent colour; on Pikachu and Lapras the hopping letter takes the accent and the rest keeps the text colour. With reduced motion, the animations stop and the name stays still.

## Do's and Don'ts

### Do:

- **Do** use the theme variables (`bg-background`, `text-muted-foreground`, `border-border`, `bg-primary`) so all three palettes and both modes work.
- **Do** keep resting surfaces flat: a 1px hairline border and no shadow. Reserve `shadow-lg` for dialogs, sheets and the unsent-changes bar.
- **Do** use `0.875rem` for body text and `0.75rem` for secondary text, with `tabular-nums` on aligned numbers.
- **Do** give every control a visible `focus-visible` 3px ring at 50% of the ring colour.
- **Do** leave a gap of the same size when a Sprite, Item icon or Type icon is missing, so rows stay aligned, and keep the type's name on a Type icon for screen readers.
- **Do** check a changed page in every option of the Display options it offers, on a phone and at `lg`.
- **Do** honour `prefers-reduced-motion`: spinners use `motion-reduce:animate-none`, and the Splash screen holds still.

### Don't:

- **Don't** hard-code a colour for a surface, text or border, or add a font file; the system stack is deliberate.
- **Don't** use a gradient, a glossy surface or Pokémon-branded chrome. The Sprites and Type icons are the only illustrations.
- **Don't** use a palette colour as decoration. It marks the current page, the primary action or a state.
- **Don't** put a thick coloured border on a rounded box. The 2px current-page underline sits under square navigation links, and the 4px edge belongs to the Compact list row.
- **Don't** add a hero section, a large illustration or decorative motion outside the Splash screen.
- **Don't** call a Round a "Match", or write UI text outside the glossary in `CONTEXT.md`.
