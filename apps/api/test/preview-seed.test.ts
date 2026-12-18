import { championsNames, displayName, judgeTeam, modOf, today } from '@myvgc/core'
import { afterEach, expect, it, vi } from 'vitest'
import { loadCalendar } from '../src/calendar'
import { PREVIEW_EMAIL, PREVIEW_PASSWORD, seedPreview } from '../scripts/preview-seed'
import { APP_URL, type TestApp, cookieFrom, createTestApp, get, json, post } from './app'

let t: TestApp
afterEach(async () => {
  await t?.client.close()
  vi.useRealTimers()
})

it('seeds the preview through the app, with Statistics showing rows without a query', async () => {
  t = await createTestApp()
  // Seed on the first day of the newest Regulation MyVGC has rules for, not the real today: from a
  // new Regulation's start date the Teams would be judged against rules the seed wasn't written for
  // (MYVGC-623). The day moves on only when a release gives the next Regulation its rules.
  const newest = (await loadCalendar(t.db)).regulations.findLast(
    (period) => modOf(period.regulation) !== null,
  )!
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${newest.start}T12:00:00`))
  const seed = await seedPreview(t.app, t.auth, APP_URL, today())

  // Each printed login works: the seeded User is the first-account Admin, then the Superadmin
  // and a plain User to grant Admin to.
  const roles: Record<string, unknown> = {}
  for (const { login, password } of seed.logins) {
    const res = login.includes('@')
      ? await post(t.app, '/api/auth/sign-in/email', { email: login, password })
      : await post(t.app, '/api/auth/sign-in/username', { username: login, password })
    expect(res.status, login).toBe(200)
    const { user } = await json(await get(t.app, '/api/auth/get-session', cookieFrom(res)))
    roles[login] = { role: user.role, username: user.username }
  }
  expect(roles).toEqual({
    [PREVIEW_EMAIL]: { role: 'admin', username: null },
    superadmin: { role: 'user', username: 'superadmin' },
    'plain@example.com': { role: 'user', username: null },
  })

  const login = await post(t.app, '/api/auth/sign-in/email', {
    email: PREVIEW_EMAIL,
    password: PREVIEW_PASSWORD,
  })
  const cookie = cookieFrom(login)

  // Every page the start-up message lists has data behind it.
  for (const { path } of seed.pages) {
    // A Round has no route of its own; its Tournament's has it. Every Pokédex entry is in
    // `/api/pokedex`.
    const api =
      path === '/statistics'
        ? '/api/statistics'
        : path.startsWith('/pokedex/')
          ? '/api/pokedex'
          : `/api${path.replace(/\/rounds\/.*/, '')}`
    expect((await get(t.app, api, cookie)).status, path).toBe(200)
  }

  const teams = await json(await get(t.app, '/api/teams', cookie))
  expect(teams.map((team: { name: string }) => team.name).sort()).toEqual([
    'Long items Team',
    'Long names Team',
    'Preview Team',
  ])
  // Legal, so a page shows the awkward case and not a legality warning.
  for (const team of teams) expect(team.legality.status, team.name).toBe('legal')

  // Six different items, the longest names in Champions: any longer one is one the Team's
  // Regulation doesn't allow (DEV-242).
  const longItems = teams.find((team: { name: string }) => team.name === 'Long items Team')
  const held: string[] = longItems.pokemon.map((build: { item: string }) => build.item)
  expect(new Set(held).size).toBe(6)
  const shortest = Math.min(...held.map((id) => displayName('item', id).length))
  const passedOver = Object.entries(championsNames().items).filter(
    ([id, name]) => name.length > shortest && !held.includes(id),
  )
  for (const [item, name] of passedOver) {
    const { problems } = judgeTeam([{ species: 'rillaboom', item }], longItems.regulation)
    expect(
      problems.map((problem) => problem.path.at(-1)),
      name,
    ).toContain('item')
  }

  const tournamentPath = seed.pages.find((page) => page.label === 'Tournament')!.path
  const tournament = await json(await get(t.app, `/api${tournamentPath}`, cookie))
  expect(tournament.regulation).toBe(
    (await json(await get(t.app, '/api/calendar', cookie))).currentRegulation,
  )
  expect(tournament.rounds).toHaveLength(5)
  expect(tournament.rounds[0].games[0]).toMatchObject({
    brought: expect.arrayContaining(['floetteeternal']),
    leads: ['floetteeternal', 'basculegion'],
  })

  // An Opponent's Team with items, abilities and moves, legal, so its rows run to several lines.
  const full = tournament.opponentTeams.find((team: { pokemon: { moves: string[] }[] }) =>
    team.pokemon.every((build) => build.moves.length === 4),
  )
  expect(full.pokemon).toHaveLength(6)
  for (const build of full.pokemon) {
    expect(build.item, build.species).toBeTruthy()
    expect(build.ability, build.species).toBeTruthy()
  }
  expect(judgeTeam(full.pokemon, tournament.regulation).status).toBe('legal')

  const { statistics } = await json(await get(t.app, '/api/statistics', cookie))
  expect(statistics.speciesFaced.rows.length).toBeGreaterThan(0)
  expect(statistics.user.leads.rows.length).toBeGreaterThan(0)
  expect(
    statistics.opponent.leadPairs.rows.map((row: { species: string[] }) => row.species),
  ).toContainEqual(['basculegion', 'incineroar'])
})
