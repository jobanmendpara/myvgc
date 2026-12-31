// The main areas of the app: the Dashboard is home, then the order a User reaches for the rest
// at an event, and last the Pokédex, for looking things up.
import {
  dashboardPath,
  opponentsPath,
  pokedexPath,
  statisticsPath,
  teamsPath,
  tournamentsPath,
} from './paths'
/** The main areas as the desktop sidebar groups them. */
export const AREA_GROUPS = [
  {
    label: 'Compete',
    areas: [
      { to: dashboardPath, label: 'Dashboard' },
      { to: tournamentsPath, label: 'Tournaments' },
      { to: teamsPath, label: 'Teams' },
      { to: opponentsPath, label: 'Opponents' },
    ],
  },
  { label: 'Review', areas: [{ to: statisticsPath, label: 'Statistics' }] },
  { label: 'Reference', areas: [{ to: pokedexPath, label: 'Pokédex' }] },
]

/** The main areas in one list, as the header and the menu drawer show them. */
export const AREAS = AREA_GROUPS.flatMap((group) => group.areas)

/** Whether the page at `path` belongs to the area at `to`. */
export const isInArea = (path: string, to: string) => path === to || path.startsWith(`${to}/`)

/**
 * The Pokédex sub page the User is on, or null outside the Pokédex. An entry's address says
 * which; on the Pokédex itself it is the list's open tab.
 */
export function pokedexSubPage<T extends string>(path: string, tab: T): T | 'types' | null {
  if (!isInArea(path, pokedexPath)) return null
  const segment = path.slice(pokedexPath.length + 1).split('/')[0]
  if (!segment) return tab
  return segment as T | 'types'
}
