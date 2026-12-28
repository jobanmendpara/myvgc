// The main areas of the app: the Dashboard is home, then the order a User reaches for the rest
// at an event, and last the Pokédex, for looking things up.
export const AREAS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/tournaments', label: 'Tournaments' },
  { to: '/teams', label: 'Teams' },
  { to: '/opponents', label: 'Opponents' },
  { to: '/statistics', label: 'Statistics' },
  { to: '/pokedex', label: 'Pokédex' },
]

/** Whether the page at `path` belongs to the area at `to`. */
export const isInArea = (path: string, to: string) => path === to || path.startsWith(`${to}/`)
