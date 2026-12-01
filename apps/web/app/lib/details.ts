// The details a Short card shows (DEV-303): a move's, item's or ability's, or a Pokémon's Type
// matchups.

/** What a Short card is about. The first three are the Pokédex's own kinds of entry. */
export type DetailKind = 'moves' | 'items' | 'abilities' | 'types'

/**
 * A screen with no hover, such as a phone's: there a tap on the name opens the Short card
 * instead. Told by the input, not the width, so a narrow window on a desktop still hovers.
 */
export const NO_HOVER_QUERY = '(hover: none)'
