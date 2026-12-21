// What `pnpm preview` puts in its throwaway database (DEV-184, DEV-197): a User with Teams, a
// Tournament with Rounds, Games and Opponents, the Superadmin and a plain User (DEV-446), and the
// awkward cases a UI change should be looked at with (long species names, the longest item names
// (DEV-242), and an Opponent's Team with items, abilities and moves). It goes through the app's
// own routes, as the web app would, so whatever the routes check is checked here too; only the
// Superadmin, which no route can create, is set up server-side. Tested by test/preview-seed.test.ts.
import { readFileSync } from 'node:fs'
import {
  type CalendarDate,
  type CalendarView,
  type GameInput,
  type NewRound,
  type NewTeam,
  type NewTournament,
  type Regulation,
  type SavedRound,
  type TeamView,
  type TournamentView,
  championsNames,
  currentRegulation,
  judgeTeam,
  readPaste,
} from '@myvgc/core'
import type { Hono } from 'hono'
import type { AppEnv } from '../src/app'
import type { Auth } from '../src/auth'
import { SUPERADMIN_USERNAME } from '../src/roles'
import { setUpSuperadmin } from '../src/superadmin-account'

export const PREVIEW_EMAIL = 'preview@example.com'
export const PREVIEW_PASSWORD = 'preview-password'
/** A plain User, for the Superadmin to grant Admin to. */
export const PREVIEW_PLAIN_EMAIL = 'plain@example.com'

/** A seeded page, by what it shows and its path in the web app. */
export interface SeededPage {
  label: string
  path: string
}

/** A seeded account, by who it is and what goes in the login form's first field. */
export interface SeededLogin {
  label: string
  login: string
  password: string
}

export interface PreviewSeed {
  /** The seeded User with the data, an Admin, whom screenshots log in as. */
  email: string
  password: string
  /** Every seeded account: the seeded User, the Superadmin and a plain User. */
  logins: SeededLogin[]
  pages: SeededPage[]
}

// The 2026 World Championships winner's team list, as in the smoke test.
const WORLDS_PASTE = readFileSync(
  new URL('../../../packages/core/test/fixtures/worlds-2026-yamazaki-ots.txt', import.meta.url),
  'utf8',
)

// Species with the longest names that are legal in Champions; the API turned down Urshifu,
// Amoonguss, Tornadus and Ogerpon-Hearthflame on 2026-11-23.
const LONG_NAMES_PASTE = [
  'Sinistcha-Masterpiece',
  'Tauros-Paldea-Combat',
  'Alcremie-Rainbow-Swirl',
  'Vivillon-High Plains',
  'Maushold-Four',
  'Kommo-o',
]
  .map((species) => `${species}\n- Protect\n`)
  .join('\n')

// Who holds the longest item names in Champions (DEV-242). Any species may hold any item.
const LONG_ITEM_HOLDERS = [
  `Rillaboom
Ability: Grassy Surge
- Fake Out
- Grassy Glide
- Wood Hammer
- U-turn`,
  `Charizard
Ability: Blaze
- Flare Blitz
- Dragon Claw
- Dragon Dance
- Protect`,
  `Ninetales-Alola
Ability: Snow Warning
- Blizzard
- Aurora Veil
- Moonblast
- Protect`,
  `Kangaskhan
Ability: Scrappy
- Fake Out
- Double-Edge
- Sucker Punch
- Protect`,
  `Victreebel
Ability: Chlorophyll
- Sleep Powder
- Leaf Storm
- Sludge Bomb
- Protect`,
  `Kingambit
Ability: Defiant
- Kowtow Cleave
- Sucker Punch
- Iron Head
- Protect`,
]

/**
 * A paste of the holders, each with one of the longest item names `regulation` allows. Picked from
 * the data, so a Data bump that adds a longer name changes the seed rather than breaking it.
 */
function longItemsPaste(regulation: Regulation): string {
  const allowed = (item: string) =>
    !judgeTeam([{ species: 'rillaboom', item }], regulation).problems.some((problem) =>
      problem.path.includes('item'),
    )
  const longest = Object.entries(championsNames().items)
    .filter(([id]) => allowed(id))
    .map(([, name]) => name)
    .sort((a, b) => b.length - a.length)
  return LONG_ITEM_HOLDERS.map((build, i) => build.replace('\n', ` @ ${longest[i]}\n`)).join('\n\n')
}

// An Opponent's Team with an item, ability, Nature and four moves on each Pokémon, so its rows run
// to several lines (DEV-199). Legal
// in Champions: test/preview-seed.test.ts judges it.
const FULL_OPPONENT_PASTE = `Incineroar @ Sitrus Berry
Ability: Intimidate
Careful Nature
- Fake Out
- Flare Blitz
- Parting Shot
- Will-O-Wisp

Basculegion @ Choice Scarf
Ability: Adaptability
Adamant Nature
- Wave Crash
- Last Respects
- Aqua Jet
- Protect

Whimsicott @ Focus Sash
Ability: Prankster
Timid Nature
- Tailwind
- Moonblast
- Encore
- Protect

Archaludon @ Leftovers
Ability: Stamina
Modest Nature
- Electro Shot
- Flash Cannon
- Draco Meteor
- Protect

Pelipper @ Mystic Water
Ability: Drizzle
Modest Nature
- Weather Ball
- Hurricane
- Tailwind
- Protect

Farigiraf @ Lum Berry
Ability: Armor Tail
Quiet Nature
- Psychic
- Hyper Voice
- Trick Room
- Helping Hand
`

function buildsOf(paste: string) {
  const read = readPaste(paste)
  if (!read.ok) throw new Error(`A seeded paste doesn't read: ${read.errors[0]?.message}`)
  return read.pokemon
}

/** A Game as the Round form sends it. */
const game = (
  number: 1 | 2 | 3,
  result: 'win' | 'loss',
  [brought, leads]: [string[], string[]],
  [opponentBrought, opponentLeads]: [string[], string[]],
): GameInput => ({ number, result, brought, leads, opponentBrought, opponentLeads })

const species = (ids: string[]) => ids.map((id) => ({ species: id }))

/** Where the seed sends its requests: the app itself, or an installed app over HTTPS (MYVGC-891). */
export interface Requester {
  request(path: string, init?: RequestInit): Response | Promise<Response>
}

/** The cookie header a sign-up or log-in reply sets. */
export function cookieOf(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
}

/** Signs up `email` through `requester`, as the web app does. */
export function signUpAs(
  requester: Requester,
  appUrl: string,
  email: string,
  name: string,
  password: string,
) {
  return requester.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: appUrl },
    body: JSON.stringify({ email, password, name }),
  })
}

/**
 * Signs up the preview User and fills their account through `app`, as of `today`. Everything is in
 * the Regulation in force on `today`, which is what Statistics shows without a query. The preview
 * User is the first account, so an Admin; then `auth`, on the same database, sets up the
 * Superadmin, which no route can, and a plain User signs up (ADR 38).
 */
export async function seedPreview(
  app: Hono<AppEnv>,
  auth: Auth,
  appUrl: string,
  today: CalendarDate,
): Promise<PreviewSeed> {
  const signUp = await signUpAs(app, appUrl, PREVIEW_EMAIL, 'Preview', PREVIEW_PASSWORD)
  if (!signUp.ok) throw new Error(`Signing up the preview User failed: ${signUp.status}`)
  await setUpSuperadmin(auth, PREVIEW_PASSWORD)
  const plain = await signUpAs(app, appUrl, PREVIEW_PLAIN_EMAIL, 'Plain', PREVIEW_PASSWORD)
  if (!plain.ok) throw new Error(`Signing up the plain User failed: ${plain.status}`)
  const pages = await seedAccount(app, appUrl, cookieOf(signUp), today)
  return {
    email: PREVIEW_EMAIL,
    password: PREVIEW_PASSWORD,
    logins: [
      { label: 'the seeded User, an Admin', login: PREVIEW_EMAIL, password: PREVIEW_PASSWORD },
      {
        label: 'the Superadmin',
        login: SUPERADMIN_USERNAME,
        password: PREVIEW_PASSWORD,
      },
      { label: 'a plain User', login: PREVIEW_PLAIN_EMAIL, password: PREVIEW_PASSWORD },
    ],
    pages,
  }
}

/**
 * Fills the signed-in User's account through `requester`: Teams, a Tournament with Rounds and
 * Opponents. `cookie` is the User's session; `appUrl` is the address the app knows itself by. It
 * is what `pnpm preview` and the UAT loader (scripts/seed-uat.ts) both seed.
 */
export async function seedAccount(
  requester: Requester,
  appUrl: string,
  cookie: string,
  today: CalendarDate,
): Promise<SeededPage[]> {
  async function send<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<T> {
    const res = await requester.request(path, {
      method,
      headers: { 'content-type': 'application/json', origin: appUrl, cookie },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`${method} ${path} failed: ${res.status} ${await res.text()}`)
    return (await res.json()) as T
  }

  const calendar = (await (
    await requester.request('/api/calendar', { headers: { origin: appUrl, cookie } })
  ).json()) as CalendarView
  const regulation = currentRegulation(calendar, today)
  const addTeam = async (name: string, paste: string) =>
    (
      await send<{ team: TeamView }>('POST', '/api/teams', {
        name,
        regulation,
        paste,
      } satisfies NewTeam)
    ).team

  const worlds = await addTeam('Preview Team', WORLDS_PASTE)
  const longNames = await addTeam('Long names Team', LONG_NAMES_PASTE)
  const longItems = await addTeam('Long items Team', longItemsPaste(regulation))

  const tournament = await send<TournamentView>('POST', '/api/tournaments', {
    name: 'Preview Regional Championships',
    startDate: today,
    eventTier: 'regional',
    regulation,
    defaultBestOf: 3,
  } satisfies NewTournament)
  await send('PUT', `/api/tournaments/${tournament.id}/team`, { teamId: worlds.id })

  const logRound = (round: NewRound) =>
    send<SavedRound>('POST', `/api/tournaments/${tournament.id}/rounds`, round)

  const longOpponent = [
    'sinistchamasterpiece',
    'taurospaldeacombat',
    'alcremierainbowswirl',
    'mausholdfour',
    'kommoo',
    'incineroar',
  ]
  const first = await logRound({
    newOpponentName: 'Alexandria Montgomery-Fitzgerald',
    bestOf: 3,
    result: 'win',
    gameScore: { won: 2, lost: 1 },
    opponentTeam: species(longOpponent),
    games: [
      game(
        1,
        'win',
        [
          ['floetteeternal', 'basculegion', 'kingambit', 'dragonite'],
          ['floetteeternal', 'basculegion'],
        ],
        [longOpponent.slice(0, 4), ['sinistchamasterpiece', 'taurospaldeacombat']],
      ),
      game(
        2,
        'loss',
        [
          ['floetteeternal', 'garchomp', 'sneasler', 'kingambit'],
          ['garchomp', 'sneasler'],
        ],
        [longOpponent.slice(2), ['alcremierainbowswirl', 'incineroar']],
      ),
      game(
        3,
        'win',
        [
          ['floetteeternal', 'basculegion', 'kingambit', 'dragonite'],
          ['floetteeternal', 'basculegion'],
        ],
        [
          ['sinistchamasterpiece', 'taurospaldeacombat', 'kommoo', 'incineroar'],
          ['incineroar', 'kommoo'],
        ],
      ),
    ],
  })

  const sun = ['incineroar', 'rillaboom', 'whimsicott', 'pelipper', 'archaludon', 'farigiraf']
  const second = await logRound({
    newOpponentName: 'Sam',
    bestOf: 3,
    result: 'win',
    gameScore: { won: 2, lost: 0 },
    opponentTeam: species(sun),
    games: [
      game(
        1,
        'win',
        [
          ['floetteeternal', 'basculegion', 'kingambit', 'garchomp'],
          ['floetteeternal', 'basculegion'],
        ],
        [sun.slice(0, 4), ['incineroar', 'rillaboom']],
      ),
      game(
        2,
        'win',
        [
          ['floetteeternal', 'basculegion', 'kingambit', 'garchomp'],
          ['floetteeternal', 'basculegion'],
        ],
        [sun.slice(2), ['pelipper', 'archaludon']],
      ),
    ],
  })

  // Only part of their Team was seen, and Game 2 has no Pokémon recorded for them (ADR 21).
  await logRound({
    newOpponentName: 'Jordan Lee',
    bestOf: 3,
    result: 'loss',
    gameScore: { won: 0, lost: 2 },
    opponentTeam: species(['garchomp', 'kingambit', 'dragonite']),
    games: [
      game(
        1,
        'loss',
        [
          ['garchomp', 'sneasler', 'dragonite', 'kingambit'],
          ['garchomp', 'sneasler'],
        ],
        [
          ['garchomp', 'kingambit'],
          ['garchomp', 'kingambit'],
        ],
      ),
      game(
        2,
        'loss',
        [
          ['floetteeternal', 'basculegion', 'dragonite', 'kingambit'],
          ['dragonite', 'kingambit'],
        ],
        [[], []],
      ),
    ],
  })

  // Basculegion leads in both Games, so Statistics has a Lead pair from an Opponent's Team (DEV-199).
  const full = await logRound({
    newOpponentName: 'Riley Park',
    bestOf: 3,
    result: 'win',
    gameScore: { won: 2, lost: 0 },
    opponentTeam: buildsOf(FULL_OPPONENT_PASTE),
    games: [
      game(
        1,
        'win',
        [
          ['floetteeternal', 'basculegion', 'kingambit', 'dragonite'],
          ['floetteeternal', 'kingambit'],
        ],
        [
          ['incineroar', 'basculegion', 'whimsicott', 'archaludon'],
          ['basculegion', 'incineroar'],
        ],
      ),
      game(
        2,
        'win',
        [
          ['floetteeternal', 'basculegion', 'kingambit', 'garchomp'],
          ['floetteeternal', 'basculegion'],
        ],
        [
          ['incineroar', 'basculegion', 'pelipper', 'farigiraf'],
          ['basculegion', 'pelipper'],
        ],
      ),
    ],
  })

  await logRound({ bye: true })

  const opponentPath = (saved: SavedRound) => `/opponents/${saved.round.opponent!.id}`
  return [
    { label: 'Team', path: `/teams/${worlds.id}` },
    { label: 'Team with long species names', path: `/teams/${longNames.id}` },
    { label: 'Team with the longest item names', path: `/teams/${longItems.id}` },
    { label: 'Tournament', path: `/tournaments/${tournament.id}` },
    { label: 'Opponent with a long name and long species names', path: opponentPath(first) },
    { label: 'Opponent', path: opponentPath(second) },
    {
      label: 'Opponent with a full Opponent’s Team',
      path: opponentPath(full),
    },
    {
      label: 'Round with Games and a full Opponent’s Team',
      path: `/tournaments/${tournament.id}/rounds/${full.round.id}`,
    },
    { label: 'Opponents', path: '/opponents' },
    { label: 'Statistics', path: '/statistics' },
    { label: 'Pokédex entry with forms and Megas', path: '/pokedex/species/charizard' },
  ]
}
