// Which of Pokémon Champions' item categories each item is in (ADR 52). No data source carries
// them, so apart from Mega Stones and Berries they are kept here by hand. The rows came from
// pokechamp.gg and thechampionspedia.com on 2026-12-28, which agree; neither is official. The
// maintainer confirmed Air Balloon, Assault Vest, Mental Herb, Rocky Helmet, Scope Lens and Wide
// Lens, whose effects suggest another category.

/** Champions' item categories, in the order the Pokédex's Items tab offers them. */
export const ITEM_CATEGORIES = [
  'Stat Boost',
  'Power Boost',
  'Defense',
  'Recovery',
  'Effect Extend',
  'Berry',
  'Mega Stone',
  'Other',
] as const
export type ItemCategory = (typeof ITEM_CATEGORIES)[number]

/** The hand-kept rows, by Showdown ID: every item that is neither a Mega Stone nor a Berry. */
const LISTED: Readonly<Record<string, ItemCategory>> = {
  adrenalineorb: 'Stat Boost',
  airballoon: 'Other',
  assaultvest: 'Stat Boost',
  bigroot: 'Recovery',
  bindingband: 'Power Boost',
  blackbelt: 'Power Boost',
  blackglasses: 'Power Boost',
  brightpowder: 'Other',
  charcoal: 'Power Boost',
  choiceband: 'Stat Boost',
  choicescarf: 'Stat Boost',
  choicespecs: 'Stat Boost',
  damprock: 'Effect Extend',
  dragonfang: 'Power Boost',
  ejectbutton: 'Other',
  electricseed: 'Stat Boost',
  expertbelt: 'Power Boost',
  fairyfeather: 'Power Boost',
  flameorb: 'Other',
  focusband: 'Defense',
  focussash: 'Defense',
  grassyseed: 'Stat Boost',
  hardstone: 'Power Boost',
  heatrock: 'Effect Extend',
  icyrock: 'Effect Extend',
  ironball: 'Other',
  kingsrock: 'Other',
  leek: 'Other',
  leftovers: 'Recovery',
  lifeorb: 'Power Boost',
  lightball: 'Stat Boost',
  lightclay: 'Effect Extend',
  magnet: 'Power Boost',
  mentalherb: 'Recovery',
  metalcoat: 'Power Boost',
  metronome: 'Power Boost',
  miracleseed: 'Power Boost',
  mirrorherb: 'Stat Boost',
  mistyseed: 'Stat Boost',
  muscleband: 'Power Boost',
  mysticwater: 'Power Boost',
  nevermeltice: 'Power Boost',
  normalgem: 'Power Boost',
  poisonbarb: 'Power Boost',
  psychicseed: 'Stat Boost',
  quickclaw: 'Other',
  redcard: 'Other',
  rockyhelmet: 'Other',
  scopelens: 'Other',
  sharpbeak: 'Power Boost',
  shedshell: 'Other',
  shellbell: 'Recovery',
  silkscarf: 'Power Boost',
  silverpowder: 'Power Boost',
  smoothrock: 'Effect Extend',
  softsand: 'Power Boost',
  spelltag: 'Power Boost',
  terrainextender: 'Effect Extend',
  toxicorb: 'Other',
  twistedspoon: 'Power Boost',
  weaknesspolicy: 'Stat Boost',
  whiteherb: 'Stat Boost',
  widelens: 'Other',
  wiseglasses: 'Power Boost',
  zoomlens: 'Other',
}

/**
 * The item's category, or none for an item that has no row yet. A Mega Stone is one that makes a
 * Mega, which the Pokédex's details say; a Berry is one whose ID ends in `berry`.
 */
export function itemCategory(
  id: string,
  item: { megas?: readonly string[] } | undefined,
): ItemCategory | undefined {
  if (item?.megas?.length) return 'Mega Stone'
  if (id.endsWith('berry')) return 'Berry'
  return Object.hasOwn(LISTED, id) ? LISTED[id] : undefined
}
