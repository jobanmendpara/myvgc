// The two halves of the upgrade smoke test (#637, ADR 35), run against an app on
// BASE_URL (default http://localhost:3000) by .github/workflows/upgrade-smoke.yml:
//
//   seed   with the previous release running: sign up a User, then fill the database with a Team,
//          a Tournament with a Round, and an Opponent.
//   check  with the previous release running again, on the database this PR's migrations have
//          since changed: log in as that User, read all of it back, and write more.
//
// It only talks HTTP and imports nothing from the checkout, so it can drive any release.
//   pnpm --filter @myvgc/e2e upgrade-check seed|check
import { readFileSync } from 'node:fs'

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000'
const EMAIL = 'upgrade@example.com'
const PASSWORD = 'upgrade-test-password'
const PASTE = readFileSync(
  new URL('../../packages/core/test/fixtures/worlds-2026-yamazaki-ots.txt', import.meta.url),
  'utf8',
)

// Answers are read loosely on purpose: this drives whichever release is running, not this checkout.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>

// A client address of its own, so the sign-up and log-in limits don't meet the smoke test's.
const headers = {
  'content-type': 'application/json',
  origin: BASE_URL,
  'x-forwarded-for': '198.19.0.2',
}

async function call(
  method: string,
  path: string,
  body?: unknown,
  cookie?: string,
): Promise<Response> {
  const res = await fetch(BASE_URL + path, {
    method,
    headers: { ...headers, ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`${method} ${path} answered ${res.status}: ${await res.text()}`)
  return res
}

const cookieOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')

function expect(condition: unknown, what: string): asserts condition {
  if (!condition) throw new Error(`Expected ${what}.`)
}

async function session(signUp: boolean) {
  const res = signUp
    ? await call('POST', '/api/auth/sign-up/email', {
        email: EMAIL,
        password: PASSWORD,
        name: 'Upgrade',
      })
    : await call('POST', '/api/auth/sign-in/email', { email: EMAIL, password: PASSWORD })
  const cookie = cookieOf(res)
  expect(cookie, 'a session cookie')
  const send = async (method: string, path: string, body?: unknown) =>
    (await call(method, path, body, cookie)).json() as Promise<Json>
  const calendar = await send('GET', '/api/calendar')
  return { send, regulation: calendar.currentRegulation as string, today: calendar.today as string }
}

async function seed() {
  const { send, regulation, today } = await session(true)
  const { team } = await send('POST', '/api/teams', {
    name: 'Upgrade Team',
    regulation,
    paste: PASTE,
  })
  const tournament = await send('POST', '/api/tournaments', {
    name: 'Upgrade Open',
    startDate: today,
    eventTier: 'regional',
    regulation,
    defaultBestOf: 1,
  })
  await send('PUT', `/api/tournaments/${tournament.id}/team`, { teamId: team.id })
  await send('POST', `/api/tournaments/${tournament.id}/rounds`, {
    newOpponentName: 'Seeded Opponent',
    bestOf: 1,
    result: 'win',
    opponentTeam: [{ species: 'incineroar' }, { species: 'rillaboom' }],
  })
  console.log('Seeded a User with a Team, a Tournament with a Round, and an Opponent.')
}

async function check() {
  const { send, regulation } = await session(false)

  // Read what the previous release wrote.
  const teams = (await send('GET', '/api/teams')) as Json
  const teamList: Json[] = teams.teams ?? (teams as unknown as Json[])
  expect(
    teamList.some((t) => t.name === 'Upgrade Team'),
    'the seeded Team in the list',
  )
  const tournaments = (await send('GET', '/api/tournaments')) as unknown as Json[]
  const tournament = tournaments.find((t) => t.name === 'Upgrade Open')
  expect(tournament, 'the seeded Tournament in the list')
  const detail = await send('GET', `/api/tournaments/${tournament.id}`)
  expect(detail.rounds?.length === 1, 'the seeded Tournament to have its Round')
  const opponent = detail.rounds[0].opponent
  expect(opponent?.displayName === 'Seeded Opponent', 'the seeded Opponent on its Round')
  await send('GET', `/api/opponents/${opponent.id}`)
  await send('GET', '/api/opponents')

  // And write more: a Round against that Opponent, a new Round with a new Opponent, a Team.
  await send('POST', `/api/tournaments/${tournament.id}/rounds`, {
    opponentId: opponent.id,
    bestOf: 1,
    result: 'loss',
  })
  await send('POST', `/api/tournaments/${tournament.id}/rounds`, {
    newOpponentName: 'Opponent after the upgrade',
    bestOf: 1,
    result: 'win',
  })
  await send('POST', '/api/teams', { name: 'Team after the upgrade', regulation, paste: PASTE })
  const after = await send('GET', `/api/tournaments/${tournament.id}`)
  expect(after.rounds?.length === 3, 'three Rounds after writing two')
  console.log('The previous release reads and writes on the migrated database.')
}

const step = process.argv[2]
if (step !== 'seed' && step !== 'check') {
  console.error('Usage: upgrade-check seed|check')
  process.exit(1)
}
try {
  await (step === 'seed' ? seed() : check())
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
