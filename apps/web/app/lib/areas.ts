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
export const AREAS = [
  { to: dashboardPath, label: 'Dashboard' },
  { to: tournamentsPath, label: 'Tournaments' },
  { to: teamsPath, label: 'Teams' },
  { to: opponentsPath, label: 'Opponents' },
  { to: statisticsPath, label: 'Statistics' },
  { to: pokedexPath, label: 'Pokédex' },
]

/** Whether the page at `path` belongs to the area at `to`. */
export const isInArea = (path: string, to: string) => path === to || path.startsWith(`${to}/`)
