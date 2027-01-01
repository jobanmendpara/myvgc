import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { ADMIN } from './admin'
import { expect, sharedClientAddress, test } from './client'

// The 2026 World Championships winner's open team list, a real paste also used by the
// paste reader's tests.
const PASTE = readFileSync(
  new URL('../../packages/core/test/fixtures/worlds-2026-yamazaki-ots.txt', import.meta.url),
  'utf8',
)
// A Teamsheet filled in on teamsheet.gg, also used by the Teamsheet reader's tests.
const TEAMSHEET = fileURLToPath(
  new URL('../../packages/core/test/fixtures/teamsheet-gg-filled.pdf', import.meta.url),
)
const SPECIES = ['Floette-Eternal', 'Basculegion', 'Kingambit', 'Dragonite', 'Garchomp', 'Sneasler']

// A fresh email per test and project, since the phone and desktop projects run side by side.
const email = (prefix: string) => `${prefix}-${test.info().project.name}-${Date.now()}@example.com`

// Fills in the sign-up form already on screen, and waits for the Dashboard.
async function submitSignUp(page: Page, prefix: string) {
  await page.getByLabel('Email').fill(email(prefix))
  await page.getByLabel('Password').fill('smoke-test-password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
}

// A phone keeps the main areas and the account's actions in the Menu drawer (MYVGC-931).
const onPhone = () => test.info().project.name === 'phone'
const menuButton = (page: Page) => page.getByRole('button', { name: 'Menu', exact: true })

async function openArea(page: Page, name: string) {
  if (onPhone()) await menuButton(page).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
}

async function openAccountMenu(page: Page) {
  if (onPhone()) await menuButton(page).click()
  else await page.getByRole('button', { name: 'Account' }).click()
}

const accountItem = (page: Page, name: string) =>
  onPhone()
    ? page
        .getByRole('dialog', { name: 'Menu' })
        .getByRole(name === 'Log out' ? 'button' : 'link', { name })
    : page.getByRole('menuitem', { name })

async function signUp(page: Page, prefix: string) {
  await page.goto('/signup')
  await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible()
  await submitSignUp(page, prefix)
}

// The iOS shell adds this script to every page, and its tabs name the paths they open (ADR 55).
const shellFile = (name: string) =>
  readFileSync(new URL(`../../ios-shell/ios/App/App/${name}`, import.meta.url), 'utf8')

// The Regulation a new Team starts in: the current one, as the server's calendar says.
async function currentRegulation(page: Page): Promise<string> {
  const res = await page.request.get('/api/calendar')
  expect(res.ok()).toBe(true)
  return ((await res.json()) as { currentRegulation: string }).currentRegulation
}

// Fills in the New Tournament form already on screen, and waits for the Tournament to open.
async function submitNewTournament(page: Page, name: string) {
  await expect(page.getByRole('heading', { name: 'New Tournament' })).toBeVisible()
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Start date').fill('2026-09-19')
  await page.getByRole('button', { name: 'Save Tournament' }).click()
  await expect(page.getByTestId('tournament-name')).toHaveText(name)
}

async function createTournament(page: Page, name: string) {
  await page.goto('/tournaments/new')
  await submitNewTournament(page, name)
}

const DEV_SERVER =
  'Skipped from here: `nuxt dev` (so `pnpm preview`) has no service worker, which the offline steps need. Run them with `pnpm preview --built`.'

// Skips the rest of the test under `nuxt dev`, which registers no service worker and fetches a
// page's code only as it opens, so a page not opened yet can't open offline (MYVGC-662). The dev
// server is told by the Vite client in its page, not by the missing worker: a built app that
// registers none still fails (DEV-235).
async function skipOnDevServer(page: Page) {
  if ((await page.locator('script[src$="/@vite/client"]').count()) === 0) return
  // The list reporter doesn't print a skip's reason.
  console.log(`${test.info().title}: ${DEV_SERVER}`)
  test.skip(true, DEV_SERVER)
}

// Waits until the service worker has kept the app's files on the device. It installs in the
// background after the first page load, fetching some 700 files; cut off before it finishes, it
// never becomes active, and a page whose code it hadn't reached yet can't open (DEV-231).
async function serviceWorkerReady(page: Page) {
  await skipOnDevServer(page)
  const registered = await page.evaluate(async () => {
    for (let tries = 0; tries < 50; tries++) {
      if (await navigator.serviceWorker.getRegistration()) return true
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    return false
  })
  if (!registered) throw new Error('The app registered no service worker.')
  await page.evaluate(() => navigator.serviceWorker.ready)
}

// Cuts the signal, once the service worker has kept the app's files on the device.
async function goOffline(page: Page) {
  await serviceWorkerReady(page)
  await page.context().setOffline(true)
}

test('sign up, import a Team and see its six Pokémon', async ({ page }) => {
  // Each step waits for its page's heading before using the form: the route guard checks the
  // session before every page change, so the previous page can still be on screen.
  await page.goto('/')
  // A freshly started `nuxt dev` compiles the app on this first visit, which takes a while.
  await expect(page).toHaveURL(/\/login/, { timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()

  await page.getByRole('link', { name: 'Create an account' }).click()
  await expect(page).toHaveURL(/\/signup$/)
  await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible()
  await submitSignUp(page, 'smoke')

  // With no ANTHROPIC_API_KEY, reading images is off and its upload is hidden (ADR 24). UAT has
  // a key, so there the upload shows.
  const reading = page.waitForResponse((res) => res.url().endsWith('/api/teams/read'))
  await page.goto('/teams/new')
  await expect(page.getByRole('heading', { name: 'New Team' })).toBeVisible()
  const { images } = (await (await reading).json()) as { images: boolean }
  if (!sharedClientAddress) expect(images).toBe(false)
  await expect(page.getByRole('link', { name: /Read a Teamsheet/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Read screenshots/ })).toHaveCount(images ? 1 : 0)
  await page.getByRole('link', { name: /Import a paste/ }).click()
  await expect(page.getByRole('heading', { name: 'Import a Team' })).toBeVisible()
  await page.getByLabel('Name', { exact: true }).fill('Smoke test Team')
  await page.getByLabel('Regulation').selectOption('M-B')
  await page.getByLabel('Paste', { exact: true }).fill(PASTE)
  await page.getByLabel('Replica Team ID').fill('9TCG84KWXK')
  await page.getByLabel('Notes').fill('Lead Floette with Garchomp.')
  await page.getByRole('button', { name: 'Save Team' }).click()

  await expect(page).toHaveURL(/\/teams\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('team-name')).toHaveText('Smoke test Team')
  await expect(page.getByTestId('team-replica-team-id')).toContainText('9TCG84KWXK')
  await expect(page.getByTestId('team-notes')).toHaveText('Lead Floette with Garchomp.')
  const builds = page.getByTestId('pokemon-build')
  await expect(builds).toHaveCount(6)
  for (const [index, species] of SPECIES.entries()) {
    await expect(builds.nth(index).getByRole('heading', { level: 2 })).toHaveText(species)
  }

  // Each build card shows its Sprite, a committed file served from the app's own origin (ADR 29).
  const sprite = builds.nth(2).getByTestId('sprite')
  await sprite.scrollIntoViewIfNeeded()
  await expect(sprite).toHaveAttribute('src', '/sprites/kingambit.webp')
  await expect
    .poll(() => sprite.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0)))
    .toBeGreaterThan(0)

  // Its held item's Item icon, its Type icons, and each move's Type icon and power/accuracy
  // (DEV-224). Kowtow Cleave never misses and Low Kick's power varies.
  await expect(builds.nth(2).getByTestId('item-icon')).toHaveAttribute(
    'src',
    '/item-icons/chopleberry.webp',
  )
  const types = builds.nth(2).getByTestId('build-types').getByRole('img')
  await expect(types).toHaveCount(2)
  await expect(types.nth(0)).toHaveAccessibleName('Dark')
  await expect(types.nth(1)).toHaveAccessibleName('Steel')
  const kingambitMoves = builds.nth(2).getByRole('list', { name: 'Moves' }).locator(':scope > li')
  await expect(kingambitMoves.filter({ hasText: 'Kowtow Cleave' })).toContainText('85/—')
  await expect(kingambitMoves.filter({ hasText: 'Low Kick' })).toContainText('—/100')
  await expect(
    kingambitMoves.filter({ hasText: 'Kowtow Cleave' }).getByRole('img', { name: 'Dark' }),
  ).toBeVisible()

  // Each page's Sprite style, Type icon style and Move layout are Device settings picked from
  // Display options in the header, Inline, Compact and One column until then (DEV-180,
  // DEV-226). Each applies at once and stays on the device.
  await expect(sprite).toHaveAttribute('width', '32')
  await expect(builds.nth(2).getByTestId('move-type-badge')).toHaveCount(0)
  const optionsButton = page.getByRole('button', { name: 'Display options for Teams' })
  await expect(optionsButton).toHaveAttribute('title', 'Display options for Teams')
  await optionsButton.click()
  const optionsDialog = page.getByRole('dialog', { name: 'Display options for Teams' })
  await optionsDialog.getByText('Stacked tiles').click()
  await optionsDialog.getByText('Badges').click()
  await optionsDialog.getByText('Two columns').click()
  await expect(sprite).toHaveAttribute('width', '48')
  await optionsDialog.getByRole('button', { name: 'Close' }).click()
  await expect(optionsDialog).toBeHidden()
  const showsChoices = async () => {
    await expect(sprite).toHaveAttribute('width', '48')
    const kowtowCleave = kingambitMoves.filter({ hasText: 'Kowtow Cleave' })
    await expect(kowtowCleave.getByTestId('move-type-badge')).toBeVisible()
    // Two columns shows power/accuracy under the name too (DEV-421).
    await expect(kowtowCleave.getByTestId('move-power-accuracy')).toHaveText('85/—')
  }
  await showsChoices()
  await page.reload()
  await showsChoices()

  // Teamsheet export needs the bundled team list and font in the image (ADR 18, ADR 25).
  await page.getByTestId('export-teamsheet').click()
  await expect(page.getByRole('alertdialog', { name: 'Export Teamsheet' })).toBeVisible()
  await expect(page.getByLabel('Battle Team Number / Name')).toHaveValue('9TCG84KWXK')
  await page.getByLabel('Player Name').fill('Smoke Tester')
  const download = page.waitForEvent('download')
  await page.getByTestId('export-teamsheet-submit').click()
  expect((await download).suggestedFilename()).toBe('Smoke test Team Teamsheet.pdf')
  await expect(page.getByRole('alertdialog')).toBeHidden()

  // On wide screens the list stays beside the new Team, with its row selected.
  const wide = test.info().project.name === 'desktop'
  const row = page.getByTestId('teams-list').getByRole('link', { name: /Smoke test Team/ })
  if (wide) {
    await expect(row).toBeVisible()
    await expect(row).toHaveAttribute('aria-current', 'page')
  }

  await openArea(page, 'Teams')
  await expect(page.getByTestId('teams-list')).toContainText('Smoke test Team')
  if (wide) {
    await expect(page.getByText('Select a Team')).toBeVisible()
    await expect(row).not.toHaveAttribute('aria-current')
    // The list pane is named for its list (DEV-229).
    await expect(
      page.getByRole('complementary', { name: 'Teams' }).getByTestId('teams-list'),
    ).toBeVisible()
  }
})

test('build a one-Pokémon Team, then edit a move', async ({ page }) => {
  await signUp(page, 'smoke-build')
  // Beside the sidebar the Pokédex entry has a column of its own from 1520 px.
  if (test.info().project.name === 'desktop') {
    await page.setViewportSize({ width: 1520, height: 800 })
  }

  // Cancel goes back to the New Team chooser, or on wide screens to the empty pane.
  const wide = test.info().project.name === 'desktop'
  await page.goto('/teams/new')
  await page.getByRole('link', { name: /Build/ }).click()
  await expect(page.getByRole('heading', { name: 'Build a Team' })).toBeVisible()
  await page.getByRole('link', { name: 'Cancel' }).click()
  if (wide) await expect(page.getByText('Select a Team')).toBeVisible()
  else await expect(page.getByRole('heading', { name: 'New Team' })).toBeVisible()

  await page.goto('/teams/new')
  await page.getByRole('link', { name: /Build/ }).click()
  await expect(page.getByRole('heading', { name: 'Build a Team' })).toBeVisible()
  await page.getByLabel('Name', { exact: true }).fill('Built Team')
  // A new Team starts in the current Regulation. Check this one against M-D's, whichever is
  // current when this runs.
  await expect(page.getByLabel('Regulation')).toHaveValue(await currentRegulation(page))
  await page.getByLabel('Regulation').selectOption('M-D')

  // A move's option is also named by its Type icon, such as "Fire Flare Blitz" (DEV-225), so
  // match the option by its text.
  const pick = async (label: string, search: string) => {
    await page.getByRole('combobox', { name: label }).fill(search)
    await page
      .getByRole('option')
      .filter({ has: page.getByText(search, { exact: true }) })
      .click()
  }

  await page.getByRole('button', { name: 'Add a Pokémon' }).first().click()
  // On wide screens the build opens in columns beside the Team form, with the species' Pokédex
  // entry, and the Teams list steps aside (DEV-302).
  const entry = page.getByRole('complementary', { name: 'Pokédex entry' })
  if (wide) {
    await expect(page.getByRole('complementary', { name: 'Teams' })).toBeHidden()
    await expect(page.getByTestId('build-slot')).toHaveAttribute('aria-current', 'true')
    await expect(entry).toContainText('Pick a species')
  }
  await pick('Species', 'Incineroar')
  if (wide) {
    await expect(entry).toContainText('Intimidate')
    await expect(entry.getByRole('link', { name: 'Open the full entry ↗' })).toHaveAttribute(
      'href',
      '/pokedex/species/incineroar',
    )
  }
  await page.getByRole('combobox', { name: 'Ability' }).click()
  await expect(page.getByRole('listbox').getByRole('option')).toHaveText(['Blaze', 'Intimidate'])
  // Only a convenience: an ability that isn't the species' own can still be found and saved,
  // with a warning all the way (ADR 18).
  await pick('Ability', 'Levitate')
  const warning = "Incineroar can't have Levitate."
  await expect(page.getByTestId('build-editor')).toContainText(warning)
  // Each move option and the chosen move show the move's Type icon (DEV-225).
  await page.getByRole('combobox', { name: 'Move 1' }).fill('Fake Out')
  await expect(
    page.getByRole('option').filter({ hasText: 'Fake Out' }).getByRole('img', { name: 'Normal' }),
  ).toBeVisible()
  // A screen reader hears the Type and name, then the short description, shown or not (MYVGC-673).
  const fakeOut = page.getByRole('option', { name: 'Normal Fake Out', exact: true })
  await expect(fakeOut).toHaveAccessibleDescription(
    'Hits first. First turn out only. 100% flinch chance.',
  )
  await pick('Move 1', 'Fake Out')
  await expect(
    page.getByTestId('build-move-1-choice').getByRole('img', { name: 'Normal' }),
  ).toBeVisible()
  // The item picker shows each item's Item icon, as decoration.
  await page.getByRole('combobox', { name: 'Held item' }).fill('Sitrus Berry')
  await expect(
    page.getByRole('option').filter({ hasText: 'Sitrus Berry' }).getByTestId('item-icon'),
  ).toHaveAttribute('src', '/item-icons/sitrusberry.webp')
  await pick('Held item', 'Sitrus Berry')
  await expect(page.getByTestId('build-item-choice').getByTestId('item-icon')).toHaveAttribute(
    'src',
    '/item-icons/sitrusberry.webp',
  )
  await pick('Move 2', 'Psychic')
  const moveWarning = "Incineroar can't learn Psychic."
  await expect(page.getByTestId('build-move-2-field')).toContainText(moveWarning)
  await expect(page.getByTestId('build-move-1-field')).not.toContainText(moveWarning)
  await page.getByRole('button', { name: 'Done' }).click()
  if (wide) await expect(page.getByRole('complementary', { name: 'Teams' })).toBeVisible()
  await expect(page.getByTestId('build-warning')).toHaveText([warning, moveWarning])
  await expect(page.getByTestId('legality-note')).toHaveText("This Team isn't legal in M-D.")
  await page.getByRole('button', { name: 'Save Team' }).click()

  await expect(page).toHaveURL(/\/teams\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('pokemon-build')).toContainText('Fake Out')
  await expect(page.getByTestId('pokemon-build')).toContainText('Levitate')
  await expect(page.getByTestId('pokemon-build')).toContainText(warning)
  const moves = page.getByRole('list', { name: 'Moves' }).locator(':scope > li')
  await expect(moves.filter({ hasText: 'Psychic' })).toContainText(moveWarning)
  await expect(moves.filter({ hasText: 'Fake Out' })).not.toContainText(moveWarning)
  // The Team's own badge; on wide screens its list row shows one too.
  await expect(page.getByTestId('team-header').getByTestId('legality-badge')).toHaveText(
    'Illegal in M-D',
  )

  await page.getByRole('link', { name: 'Edit' }).click()
  await expect(page.getByRole('heading', { name: 'Edit Team' })).toBeVisible()
  await page
    .getByTestId('build-slot')
    .getByRole('button', { name: /Incineroar/ })
    .click()
  await page
    .getByTestId('build-move-1-choice')
    .getByRole('button', { name: 'Change Move 1' })
    .click()
  await pick('Move 1', 'Flare Blitz')
  if (wide) {
    // The Editor layout, a Device setting from Teams' Display options, relays out the open
    // editor at once: the Slot rail takes the Team form's place, then the Slot strip (DEV-304).
    await page.getByRole('button', { name: 'Display options for Teams' }).click()
    const options = page.getByRole('dialog', { name: 'Display options for Teams' })
    await options.getByText('Slot rail', { exact: true }).click()
    await expect(page.getByTestId('slot-rail')).toBeVisible()
    await options.getByText('Slot strip', { exact: true }).click()
    await expect(page.getByTestId('slot-strip')).toBeVisible()
    await options.getByRole('button', { name: 'Close' }).click()
    // Below 1520 px (1280 px beside the sidebar) the Slot strip's editor stays 28 rem, with the
    // folded entry beside it.
    await page.setViewportSize({ width: 1100, height: 800 })
    const editor = page.getByTestId('build-editor')
    const entry = page.getByTestId('folded-entry')
    await expect(entry).toBeVisible()
    const editorBox = (await editor.boundingBox())!
    expect(editorBox.width).toBe(448)
    expect((await entry.boundingBox())!.x).toBeGreaterThan(editorBox.x + editorBox.width)
    await page.setViewportSize({ width: 1520, height: 800 })
    const slots = page.getByRole('navigation', { name: 'Pokémon' })
    await expect(slots.getByRole('button', { name: 'Incineroar' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    await expect(page.getByLabel('Name', { exact: true })).toBeHidden()
    await slots.getByRole('button', { name: '← Back to the Team' }).click()
    await expect(page.getByLabel('Name', { exact: true })).toBeVisible()
  } else await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Save Team' }).click()

  await expect(page).toHaveURL(/\/teams\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('pokemon-build')).toContainText('Flare Blitz')
  await expect(page.getByTestId('pokemon-build')).not.toContainText('Fake Out')

  // The Editor layout stays on the device.
  if (wide) await page.reload()
  await page.getByRole('link', { name: 'Edit' }).click()
  if (wide) {
    await page
      .getByTestId('build-slot')
      .getByRole('button', { name: /Incineroar/ })
      .click()
    await expect(page.getByTestId('slot-strip')).toBeVisible()
    await page.getByRole('button', { name: '← Back to the Team' }).click()
  }
  await page.getByLabel('Regulation').selectOption('M-A')
  await expect(page.getByTestId('legality-note')).toContainText("this Team isn't checked")
  await page.getByRole('button', { name: 'Save Team' }).click()
  await expect(page).toHaveURL(/\/teams\/[0-9a-f-]{36}$/)

  await page.goto('/teams')
  await expect(page.getByTestId('legality-badge')).toHaveText('Not checked')

  // Deleting the open Team goes back to the list, or on wide screens to the empty pane.
  await page
    .getByTestId('teams-list')
    .getByRole('link', { name: /Built Team/ })
    .click()
  await expect(page.getByTestId('team-name')).toHaveText('Built Team')
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete Team' }).click()
  await expect(page.getByTestId('teams-empty')).toBeVisible()
  if (wide) await expect(page.getByText('Select a Team')).toBeVisible()
})

test('switch between Pokémon builds with the editor columns open', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'The editor columns need a wide screen.')
  await signUp(page, 'smoke-switch')
  // Beside the sidebar the Pokédex entry has a column of its own from 1520 px.
  await page.setViewportSize({ width: 1520, height: 800 })

  await page.goto('/teams/new/paste')
  await page.getByLabel('Name', { exact: true }).fill('Switching Team')
  await page.getByLabel('Regulation').selectOption('M-B')
  await page.getByLabel('Paste', { exact: true }).fill(PASTE)
  await page.getByRole('button', { name: 'Save Team' }).click()
  await expect(page.getByTestId('team-name')).toHaveText('Switching Team')
  await page.getByRole('link', { name: 'Edit' }).click()
  await expect(page.getByRole('heading', { name: 'Edit Team' })).toBeVisible()

  const slots = page.getByTestId('build-slot')
  const open = (index: number) => slots.nth(index).getByRole('button').first().click()
  const current = page.locator('[data-testid="build-slot"][aria-current="true"]')
  const editor = page.getByTestId('build-editor')
  const heading = page.locator('#build-editor-title')
  const editorSpecies = page.getByTestId('build-editor-species')
  const entry = page.getByRole('complementary', { name: 'Pokédex entry' })
  // The editor and the Pokédex entry are on this Pokémon, and only its slot is marked.
  const shows = async (index: number, species: string, id: string) => {
    await expect(heading).toHaveText(`Pokémon ${index + 1}`)
    await expect(editorSpecies).toContainText(species)
    await expect(entry.getByRole('article', { name: species })).toBeVisible()
    await expect(entry.getByRole('link', { name: 'Open the full entry ↗' })).toHaveAttribute(
      'href',
      `/pokedex/species/${id}`,
    )
    await expect(current).toHaveCount(1)
    await expect(slots.nth(index)).toHaveAttribute('aria-current', 'true')
  }

  // Another slot opens without pressing Done.
  await open(0)
  await shows(0, 'Floette-Eternal', 'floetteeternal')
  await open(1)
  await shows(1, 'Basculegion', 'basculegion')

  // The editor stays on the same Pokémon as its slot moves down and back up.
  const move = async (
    from: number,
    direction: 'Move up' | 'Move down' | 'Move left' | 'Move right',
  ) => {
    await page.getByRole('button', { name: `Options for Pokémon ${from + 1}` }).click()
    await page.getByRole('menuitem', { name: direction }).click()
  }
  await move(1, 'Move down')
  await shows(2, 'Basculegion', 'basculegion')
  await move(2, 'Move up')
  await shows(1, 'Basculegion', 'basculegion')

  // The Slot rail and Slot strip have the same menu, named for the way their slots run. Removing
  // the open build leaves the editor on the one that takes its place.
  const options = page.getByRole('dialog', { name: 'Display options for Teams' })
  const layout = async (name: 'Whole form' | 'Slot rail' | 'Slot strip') => {
    await page.getByRole('button', { name: 'Display options for Teams' }).click()
    await options.getByText(name, { exact: true }).click()
    await options.getByRole('button', { name: 'Close' }).click()
  }
  await layout('Slot strip')
  await move(1, 'Move right')
  await expect(heading).toHaveText('Pokémon 3')
  await move(2, 'Move left')
  await expect(heading).toHaveText('Pokémon 2')
  await layout('Slot rail')
  await move(1, 'Move down')
  await expect(heading).toHaveText('Pokémon 3')
  await move(2, 'Move up')
  await expect(heading).toHaveText('Pokémon 2')
  const filled = await page.getByRole('button', { name: /^Options for Pokémon/ }).count()
  await page.getByRole('button', { name: 'Options for Pokémon 2' }).click()
  await page.getByRole('menuitem', { name: 'Remove' }).click()
  await expect(page.getByRole('button', { name: /^Options for Pokémon/ })).toHaveCount(filled - 1)
  await expect(heading).toHaveText('Pokémon 2')
  await expect(editorSpecies).not.toContainText('Basculegion')
  // Back to the Team as it was, for what follows.
  await page.getByRole('button', { name: '← Back to the Team' }).click()
  await page.getByRole('link', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: /Discard/ }).click()
  await page.getByRole('link', { name: 'Edit' }).click()
  await open(1)
  await layout('Whole form')
  await shows(1, 'Basculegion', 'basculegion')

  // Enter in a Stat Points field doesn't save the Team. A browser submits a form as the key is
  // pressed, so there is nothing to wait for. The mark goes on the page, which outlives the form.
  await page.evaluate(() => {
    document.addEventListener('submit', () => (document.documentElement.dataset.submitted = 'yes'))
  })
  await editor.getByLabel('HP', { exact: true }).press('Enter')
  await expect(page.locator('html')).not.toHaveAttribute('data-submitted')

  // Escape in an open picker closes only its list. Escape again closes the columns.
  await editor.getByRole('button', { name: 'Change Move 1' }).click()
  const picker = editor.getByRole('combobox', { name: 'Move 1' })
  await picker.fill('Protect')
  await expect(page.getByRole('listbox')).toBeVisible()
  await picker.press('Escape')
  await expect(page.getByRole('listbox')).toBeHidden()
  await shows(1, 'Basculegion', 'basculegion')
  await picker.press('Escape')
  await expect(editor).toBeHidden()
  await expect(entry).toBeHidden()
  await expect(current).toHaveCount(0)
  await expect(page.getByRole('complementary', { name: 'Teams' })).toBeVisible()

  // From 1024 to 1279 px the entry folds into the top of the editor, and follows the slot too.
  await page.setViewportSize({ width: 1100, height: 800 })
  await open(0)
  const folded = page.getByTestId('folded-entry')
  const fullEntry = folded.getByRole('link', { name: 'Open the full entry ↗' })
  await folded.getByText('Pokédex entry', { exact: true }).click()
  await expect(folded.getByRole('article', { name: 'Floette-Eternal' })).toBeVisible()
  await expect(fullEntry).toHaveAttribute('href', '/pokedex/species/floetteeternal')
  await expect(entry).toHaveCount(0)
  await open(1)
  await expect(heading).toHaveText('Pokémon 2')
  await expect(folded.getByRole('article', { name: 'Basculegion' })).toBeVisible()
  await expect(fullEntry).toHaveAttribute('href', '/pokedex/species/basculegion')
})

test('a half-built Team stays through a resize across the desktop breakpoint', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'One project is enough: it resizes both ways.')
  await signUp(page, 'smoke-resize')
  await page.goto('/teams/new/build')
  const name = page.getByLabel('Name', { exact: true })
  await name.fill('Half-built Team')
  await page.getByRole('button', { name: 'Add a Pokémon' }).first().click()
  const editor = page.getByTestId('build-editor')
  await expect(editor).toBeVisible()

  // Narrow: the build moves from its column into a sheet, over the Team form.
  await page.setViewportSize({ width: 700, height: 800 })
  await expect(page.getByRole('complementary', { name: 'Teams' })).toHaveCount(0)
  await expect(editor).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(name).toHaveValue('Half-built Team')
  await expect(page.getByTestId('build-slot')).toHaveCount(1)

  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByRole('complementary', { name: 'Teams' })).toBeVisible()
  await expect(name).toHaveValue('Half-built Team')
  await expect(page.getByTestId('build-slot')).toHaveCount(1)
})

test('log a Tournament and a Round against a new Opponent', async ({ page }) => {
  await signUp(page, 'smoke-round')

  await openArea(page, 'Tournaments')
  await expect(page.getByRole('heading', { name: 'Your Tournaments' })).toBeVisible()
  await page.getByRole('link', { name: 'Log your first Tournament' }).click()
  await submitNewTournament(page, 'Smoke test Regional')

  // On wide screens the list stays beside the open Tournament, with its row selected.
  const wide = test.info().project.name === 'desktop'
  const row = page
    .getByTestId('tournaments-list')
    .getByRole('link', { name: /Smoke test Regional/ })
  if (wide) {
    await expect(row).toBeVisible()
    await expect(row).toHaveAttribute('aria-current', 'page')
  }

  await page.getByRole('link', { name: 'Log Round' }).click()
  await expect(page.getByRole('heading', { name: 'Log a Round' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Opponent' }).fill('Smoke Opponent')
  await page.getByRole('option', { name: /Add “Smoke Opponent”/ }).click()
  // Reading their open teamsheet fills in their Team for review (ADR 24); pdf-lib and the
  // Champions data must be in the image.
  const theirTeam = page.getByTestId('their-team-section')
  await theirTeam.locator('summary').click()
  await theirTeam.getByTestId('their-teamsheet-file').setInputFiles(TEAMSHEET)
  await expect(theirTeam.getByTestId('their-team').locator(':scope > li')).toHaveCount(6)
  await expect(theirTeam.getByTestId('their-pokemon-0')).toContainText('Charizard')
  await page.getByText('Win', { exact: true }).click()
  await page.getByTestId('games').locator('summary').click()
  await page.getByTestId('game-1').getByText('Win', { exact: true }).click()
  // On wide screens only the pane scrolls: picking a choice never scrolls the page past the
  // form into blank space (DEV-165).
  if (wide) expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.getByRole('button', { name: 'Log Round' }).click()

  await expect(page.getByTestId('record')).toContainText('Swiss 1-0-0')
  await expect(page.getByTestId('round')).toContainText('Smoke Opponent')
  await expect(page.getByTestId('game-line')).toHaveText('Game 1 · Win')

  if (wide) {
    await expect(row).toHaveAttribute('aria-current', 'page')
    await openArea(page, 'Tournaments')
    await expect(page.getByText('Select a Tournament')).toBeVisible()
    await expect(row).toBeVisible()
    await expect(row).not.toHaveAttribute('aria-current')

    await row.click()
    await expect(page.getByTestId('tournament-name')).toHaveText('Smoke test Regional')
    await expect(row).toBeVisible()

    // Clicking a row in the middle of a form asks before discarding the edits.
    await page.getByRole('link', { name: 'Edit details' }).click()
    await expect(page.getByRole('heading', { name: 'Edit Tournament' })).toBeVisible()
    await page.getByLabel('Name', { exact: true }).fill('Renamed Regional')
    await row.click()
    const discard = page.getByRole('alertdialog', { name: 'Discard changes?' })
    await discard.getByRole('button', { name: 'Keep editing' }).click()
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Renamed Regional')
    await row.click()
    await discard.getByRole('button', { name: 'Discard changes' }).click()
    await expect(page.getByTestId('tournament-name')).toHaveText('Smoke test Regional')
  }

  // The new Opponent is in the Opponents list, with the Round against them.
  await openArea(page, 'Opponents')
  const opponentRow = page
    .getByTestId('opponents-list')
    .getByRole('link', { name: /Smoke Opponent/ })
  // Opponents start in the Compact List style: the name and the Head-to-head record.
  await expect(opponentRow).toContainText('1-0-0')
  if (wide) await expect(page.getByText('Select an Opponent')).toBeVisible()
  await opponentRow.click()
  await expect(page.getByTestId('opponent-name')).toHaveText('Smoke Opponent')
  // Their Team was saved with the Round, keeping only what an open teamsheet shows.
  const savedTeam = page.getByRole('list', { name: "Opponent's Team" })
  await expect(savedTeam.locator(':scope > li')).toHaveCount(6)
  await expect(savedTeam).toContainText('Charizard @ Charizardite Y')

  if (wide) {
    await expect(opponentRow).toHaveAttribute('aria-current', 'page')

    // Adding an Opponent lands on them, selected.
    await page.getByRole('button', { name: 'New', exact: true }).click()
    await page.getByLabel('Name', { exact: true }).fill('Second Opponent')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByTestId('opponent-name')).toHaveText('Second Opponent')
    const secondRow = page
      .getByTestId('opponents-list')
      .getByRole('link', { name: /Second Opponent/ })
    await expect(secondRow).toHaveAttribute('aria-current', 'page')

    // Clicking another row in the middle of an edit asks before discarding it.
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await page.getByLabel('Display name').fill('Renamed Opponent')
    await opponentRow.click()
    const discard = page.getByRole('alertdialog', { name: 'Discard changes?' })
    await discard.getByRole('button', { name: 'Keep editing' }).click()
    await expect(page.getByLabel('Display name')).toHaveValue('Renamed Opponent')
    await opponentRow.click()
    await discard.getByRole('button', { name: 'Discard changes' }).click()
    await expect(page.getByTestId('opponent-name')).toHaveText('Smoke Opponent')
    await expect(opponentRow).toHaveAttribute('aria-current', 'page')

    // Merging a duplicate keeps the survivor open and selected, and drops the duplicate's row.
    await page.getByRole('button', { name: 'Merge another Opponent into this one…' }).click()
    const merge = page.getByRole('alertdialog', { name: 'Merge into Smoke Opponent' })
    await merge.getByRole('combobox', { name: 'Duplicate' }).fill('Second')
    await merge.getByRole('option', { name: 'Second Opponent', exact: true }).click()
    await expect(merge.getByTestId('merge-summary')).toContainText('Second Opponent')
    await merge.getByRole('button', { name: 'Merge', exact: true }).click()
    await expect(merge).toBeHidden()
    await expect(page.getByRole('status')).toHaveText('Merged Second Opponent into Smoke Opponent.')
    await expect(page.getByTestId('opponent-name')).toHaveText('Smoke Opponent')
    await expect(page.getByText('Also: Second Opponent')).toBeVisible()
    await expect(opponentRow).toHaveAttribute('aria-current', 'page')
    await expect(secondRow).toHaveCount(0)
  }

  // Deleting the open Opponent goes back to the list, or on wide screens to the empty pane.
  await openArea(page, 'Opponents')
  await page.getByRole('button', { name: 'New', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Short-lived Opponent')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByTestId('opponent-name')).toHaveText('Short-lived Opponent')
  await page.getByRole('button', { name: 'Delete Opponent' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete Opponent' }).click()
  await expect(page.getByTestId('opponents-list')).toContainText('Smoke Opponent')
  await expect(page.getByTestId('opponents-list')).not.toContainText('Short-lived Opponent')
  if (wide) await expect(page.getByText('Select an Opponent')).toBeVisible()
})

test('see a Statistic, and the Rounds and Games behind it', async ({ page }) => {
  await signUp(page, 'smoke-statistics')
  await createTournament(page, 'Statistics Regional')

  // A best-of-3 Round won 2-1, the Opponent Bringing Incineroar every Game. Picked for their side
  // in Game 1, it joins their Team (ADR 22) and is offered in the next Games.
  await page.getByRole('link', { name: 'Log Round' }).click()
  await expect(page.getByRole('heading', { name: 'Log a Round' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Opponent' }).fill('Statistics Opponent')
  await page.getByRole('option', { name: /Add “Statistics Opponent”/ }).click()
  await page.getByRole('group', { name: 'Best of' }).getByText('Best of 3').click()
  await page
    .getByRole('group', { name: 'Game score (yours first)' })
    .getByText('2-1', { exact: true })
    .click()
  await page.getByTestId('games').locator('summary').click()
  const theirSide = (game: number) =>
    page.getByTestId(`game-${game}`).getByRole('group', { name: /^Opponent/ })
  await theirSide(1).getByRole('combobox', { name: 'Other species…' }).fill('Incineroar')
  await theirSide(1).getByRole('option', { name: 'Incineroar', exact: true }).click()
  for (const [game, result] of [
    [1, 'Win'],
    [2, 'Loss'],
    [3, 'Win'],
  ] as const) {
    if (game > 1)
      await theirSide(game)
        .getByRole('button', { name: /^Incineroar/ })
        .click()
    await page.getByTestId(`game-${game}`).getByText(result, { exact: true }).click()
  }
  await page.getByRole('button', { name: 'Log Round' }).click()
  await expect(page.getByTestId('round')).toContainText('Statistics Opponent')

  // The page shows the Regulation in force today by default; the Tournament's, from its start
  // date, may be another, so show every Regulation.
  await page.goto('/statistics?regulation=all')
  await expect(page.getByRole('heading', { name: 'Statistics', exact: true })).toBeVisible()

  // Species faced counts Rounds: Incineroar was on their Team in one Round, won 2-1.
  const faced = page.getByRole('region', { name: 'Species faced' })
  const facedRow = faced.getByRole('row').filter({ hasText: 'Incineroar' })
  await expect(facedRow.getByRole('cell')).toHaveText([/Incineroar/, '1', '1-0-0', '100%'])
  await facedRow.getByRole('button', { name: 'Incineroar' }).click()
  const round = faced.getByRole('link')
  await expect(round).toHaveCount(1)
  await expect(round).toContainText('Statistics Regional, Round 1')
  await expect(round).toContainText('vs Statistics Opponent')
  await expect(round).toContainText('Win 2-1')

  // Their Brought Pokémon count Games: Incineroar in all three, won two.
  const brought = page.getByRole('region', { name: 'Opponent’s Brought Pokémon' })
  await expect(brought).toContainText('Based on all 3 Games')
  const broughtRow = brought.getByRole('row').filter({ hasText: 'Incineroar' })
  await expect(broughtRow.getByRole('cell')).toHaveText([/Incineroar/, '3', '2-1-0', '67%'])
  await broughtRow.getByRole('button', { name: 'Incineroar' }).click()
  const games = brought.getByRole('link')
  await expect(games).toHaveCount(3)
  for (const [index, result] of ['Win', 'Loss', 'Win'].entries()) {
    await expect(games.nth(index)).toContainText(`Statistics Regional, Round 1, Game ${index + 1}`)
    await expect(games.nth(index)).toContainText(result)
  }

  // Each one links to its Round.
  await games.nth(1).click()
  await expect(page).toHaveURL(/\/tournaments\/[0-9a-f-]{36}\/rounds\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { name: 'Edit Round' })).toBeVisible()
  await expect(page.getByTestId('game-2').getByRole('radio', { name: 'Loss' })).toBeChecked()
})

test('the Dashboard shows skeletons shaped like its numbers while they load, then the numbers', async ({
  page,
}) => {
  await signUp(page, 'smoke-skeleton')

  // A held answer, so the skeleton can be seen waiting for it.
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(/\/api\/dashboard(\?|$)/, async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/dashboard')

  const skeleton = page.getByTestId('dashboard-skeleton')
  await expect(skeleton).toBeVisible()
  await expect(skeleton.getByRole('status')).toHaveText('Loading the dashboard')
  await expect(page.getByText('Loading…', { exact: true })).toHaveCount(0)
  await expect(page.getByTestId('dashboard-tiles')).toHaveCount(0)

  release()
  await expect(skeleton).toHaveCount(0)
  await expect(page.getByTestId('dashboard-empty')).toBeVisible()
  await expect(page.getByText('Loading the dashboard')).toHaveCount(0)
})

test('a list shows skeleton rows while its items load', async ({ page }) => {
  await signUp(page, 'smoke-list-skeleton')

  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(/\/api\/tournaments(\?|$)/, async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/tournaments')

  const skeleton = page.getByTestId('list-skeleton')
  await expect(skeleton).toBeVisible()
  await expect(skeleton.getByRole('status')).toHaveText('Loading your Tournaments')
  await expect(page.getByText('Loading…', { exact: true })).toHaveCount(0)

  release()
  await expect(skeleton).toHaveCount(0)
})

test('Statistics show skeleton tables while they load, then the tables', async ({ page }) => {
  await signUp(page, 'smoke-statistics-skeleton')

  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(/\/api\/statistics(\?|$)/, async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/statistics')

  const skeleton = page.getByTestId('statistics-skeleton')
  await expect(skeleton).toBeVisible()
  await expect(skeleton.getByRole('status')).toHaveText('Loading your Statistics')
  await expect(page.getByText('Loading…', { exact: true })).toHaveCount(0)

  release()
  await expect(skeleton).toHaveCount(0)
  await expect(page.getByText('Loading your Statistics')).toHaveCount(0)
})

test('a list with no signal and nothing saved says so, not an endless skeleton', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-list-offline')
  await skipOnDevServer(page)

  // Nothing about the Tournaments is saved on this device yet, and the signal is gone. The page's
  // own files are fetched first, as the service worker would have them.
  if (onPhone()) await menuButton(page).click()
  const link = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Tournaments' })
  await link.hover()
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  await link.click()
  await expect(page).toHaveURL(/\/tournaments$/)

  await expect(page.getByTestId('list-offline')).toHaveText(
    /Offline, nothing saved yet.*Your Tournaments will show when you're back online/,
  )
  await expect(page.getByTestId('list-skeleton')).toHaveCount(0)

  // Back online, the list loads.
  await context.setOffline(false)
  await expect(page.getByTestId('list-offline')).toHaveCount(0)
  await expect(page.getByTestId('tournaments-empty')).toBeVisible()
})

test('find a Pokémon in the Pokédex by name or by type, and follow its forms, also with no signal', async ({
  page,
}) => {
  await signUp(page, 'pokedex')
  await openArea(page, 'Pokédex')
  await expect(page).toHaveURL(/\/pokedex$/)

  // By name.
  await page.getByRole('searchbox', { name: 'Find a Pokémon' }).fill('Incineroar')
  await page.getByRole('link', { name: /Incineroar/ }).click()
  await expect(page).toHaveURL(/\/pokedex\/species\/incineroar$/)
  const entry = page.getByRole('article', { name: 'Incineroar' })
  await expect(entry.getByRole('heading', { name: 'Incineroar' })).toBeVisible()
  // The Pokédex's details have arrived and are kept on the device.
  await expect(entry).toContainText('Intimidate')
  await expect(entry).toContainText('Low Kick and Grass Knot: 80 power')

  // With no signal, by type, then from Charizard to Charizard-Mega-X.
  await goOffline(page)
  await page.goto('/pokedex')
  await page.getByRole('searchbox', { name: 'Find a Pokémon' }).fill('')
  const types = page.getByRole('group', { name: 'Filter by type, up to two' })
  await types.getByRole('button', { name: 'Fire' }).click()
  await types.getByRole('button', { name: 'Dark' }).click()
  const list = page.getByTestId('pokedex-species-list')
  await expect(list.getByRole('link', { name: /Incineroar/ })).toBeVisible()
  await expect(list.getByRole('link', { name: /Charizard/ })).toHaveCount(0)
  await types.getByRole('button', { name: 'Fire' }).click()
  await types.getByRole('button', { name: 'Dark' }).click()

  await page.getByRole('searchbox', { name: 'Find a Pokémon' }).fill('Charizard')
  await list.getByRole('link', { name: /^Charizard Fire Flying$/ }).click()
  await page
    .getByRole('navigation', { name: 'Forms' })
    .getByRole('link', { name: 'Charizard-Mega-X' })
    .click()
  await expect(page).toHaveURL(/\/pokedex\/species\/charizardmegax$/)
  const mega = page.getByRole('article', { name: 'Charizard-Mega-X' })
  await expect(mega.getByTestId('mega-stone')).toHaveText('Charizardite X')
  await page.context().setOffline(false)
})

test('a Type icon on a species or move entry opens the Types page with that type picked, also in a new tab', async ({
  page,
}) => {
  await signUp(page, 'pokedex-type-link')
  const wide = test.info().project.name === 'desktop'
  const filter = () => page.getByRole('group', { name: 'Filter by type, up to two' })
  // The list sits beside the entry on a wide screen; on a phone, go back to it.
  const showList = async () => {
    if (!wide) await openArea(page, 'Pokédex')
  }

  // From a species entry: Incineroar's Fire icon picks Fire for the chart and the Pokémon list.
  await page.goto('/pokedex/species/incineroar')
  await page.getByRole('main').getByRole('link', { name: 'Fire', exact: true }).first().click()
  await expect(page).toHaveURL(/\/pokedex\/types$/)
  await expect(page.getByRole('heading', { name: 'Fire', level: 2 })).toBeVisible()
  await showList()
  await expect(filter().getByRole('button', { name: 'Fire' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const list = page.getByTestId('pokedex-species-list')
  await expect(list.getByRole('link', { name: /^Arcanine Fire$/ })).toBeVisible()
  await expect(list.getByRole('link', { name: /Vaporeon/ })).toHaveCount(0)

  // From a move entry, replacing the earlier pick.
  await page.goto('/pokedex/moves/fakeout')
  await page.getByRole('main').getByRole('link', { name: 'Normal', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Normal', level: 2 })).toBeVisible()
  await showList()
  await expect(filter().getByRole('button', { name: 'Normal' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(filter().getByRole('button', { name: 'Fire' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )

  // The type is in the address, so the link opens the same way in a new tab.
  await page.goto('/pokedex/types?type=water')
  await expect(page.getByRole('heading', { name: 'Water', level: 2 })).toBeVisible()
  await expect(page).toHaveURL(/\/pokedex\/types$/)
})

test("pick two types on the Pokédex's Types page and see their Type matchups, also with no signal", async ({
  page,
}) => {
  await signUp(page, 'pokedex-types')
  await goOffline(page)
  await page.goto('/pokedex')
  // The list's Types tab: the desktop sidebar has a Types link too.
  await page
    .getByLabel('Pokédex', { exact: true })
    .getByRole('link', { name: 'Types', exact: true })
    .click()
  await expect(page).toHaveURL(/\/pokedex\/types$/)
  await expect(page.getByRole('heading', { name: 'Types', level: 1 })).toBeVisible()

  const picker = page.getByRole('group', { name: 'Pick one or two types' })
  await picker.getByRole('button', { name: 'Water' }).click()
  await picker.getByRole('button', { name: 'Ground' }).click()
  const matchups = page.getByTestId('types-matchups')
  await expect(matchups.locator('[data-multiplier="4"]').getByRole('img')).toHaveAccessibleName(
    'Grass',
  )
  await expect(matchups.locator('[data-multiplier="0"]').getByRole('img')).toHaveAccessibleName(
    'Electric',
  )
  await expect(page.getByRole('heading', { name: 'Ground attacks' })).toBeVisible()

  // The whole chart: Electric on Ground is 0. The first pick's column and the second pick's row
  // are highlighted, and the cell where they cross, Ground on Water, is outlined.
  const chart = page.getByRole('table', { name: 'Type chart' })
  await expect(chart.getByRole('row')).toHaveCount(19)
  await expect(chart.locator('[data-picked]')).toHaveCount(3)
  await expect(chart.locator('[data-picked="crossing"]')).toHaveAttribute(
    'title',
    'Ground on Water: 1×',
  )
  await expect(chart.locator('[data-picked="column"]').getByRole('img')).toHaveAccessibleName(
    'Water',
  )
  await expect(chart.locator('[data-picked="row"]').getByRole('img')).toHaveAccessibleName('Ground')
  await expect(
    chart.getByTitle('Electric on Ground: 0×').locator('[aria-hidden="true"]'),
  ).toHaveText('0')

  // With two picked, the others can't be picked until one is deselected (MYVGC-583).
  const fire = picker.getByRole('button', { name: 'Fire' })
  await expect(fire).toBeDisabled()
  await expect(fire).toHaveAccessibleDescription('Deselect a type to pick another.')
  // Unpicking Water leaves Ground its row, and the next pick takes the freed column.
  await picker.getByRole('button', { name: 'Water' }).click()
  await expect(chart.locator('[data-picked="row"]').getByRole('img')).toHaveAccessibleName('Ground')
  await expect(chart.locator('[data-picked="column"]')).toHaveCount(0)
  await picker.getByRole('button', { name: 'Water' }).click()

  // The picks last for the browser tab's session, so a reload keeps them.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Water / Ground', level: 2 })).toBeVisible()
  await expect(chart.locator('[data-picked="column"]').getByRole('img')).toHaveAccessibleName(
    'Water',
  )
  await expect(chart.locator('[data-picked="row"]').getByRole('img')).toHaveAccessibleName('Ground')

  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(matchups).toHaveCount(0)
  await page.context().setOffline(false)
})

test('on a phone, the type chart scrolls its box to where the picked types cross', async ({
  page,
}) => {
  // Desktop shows the whole chart, so there's nothing to scroll there.
  test.skip(test.info().project.name !== 'phone', 'phone width only')
  await signUp(page, 'pokedex-types-scroll')
  await page.goto('/pokedex/types')
  await expect(page.getByRole('heading', { name: 'Types', level: 1 })).toBeVisible()

  // Ghost's column is far to the right, out of view until the box scrolls (MYVGC-649).
  const picker = page.getByRole('group', { name: 'Pick one or two types' })
  await picker.getByRole('button', { name: 'Ghost' }).click()
  await picker.getByRole('button', { name: 'Normal' }).click()
  const box = page.getByTestId('type-chart')
  const crossing = box.locator('[data-picked="crossing"]')
  await expect(crossing).toHaveAttribute('title', 'Normal on Ghost: 0×')

  // How far the cell sticks out of what can be seen of the box: within the screen's width and
  // clear of the sticky headers. Polled, since the scroll is smooth. Playwright's toBeInViewport would
  // also need the page scrolled down to the chart, which picking a type doesn't do.
  await expect
    .poll(() =>
      box.evaluate((el) => {
        const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect()
        const cell = rect('[data-picked="crossing"]')
        const bounds = el.getBoundingClientRect()
        const left = bounds.left + el.clientLeft
        const top = bounds.top + el.clientTop
        return Math.max(
          0,
          rect('tbody th').right - cell.left,
          rect('thead th').bottom - cell.top,
          cell.right - Math.min(left + el.clientWidth, document.documentElement.clientWidth),
          cell.bottom - (top + el.clientHeight),
        )
      }),
    )
    // Cell edges can land on fractions of a pixel.
    .toBeLessThan(1)
  // Without this, a chart that fitted the screen would pass with nothing scrolling.
  expect(await box.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  // Only the box scrolls sideways, never the page into blank space (MYVGC-935).
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0)
})

test("switch the Types page's Types layout, and go from List to the Fire entry and a Fire move", async ({
  page,
}) => {
  await signUp(page, 'pokedex-types-layout')
  await page.goto('/pokedex/types')
  const chart = page.getByRole('table', { name: 'Type chart' })
  await expect(chart).toBeVisible()

  // List, from Display options: a row per type in place of the chart, kept after a reload.
  await page.getByRole('button', { name: 'Display options for Types' }).click()
  const dialog = page.getByTestId('display-options-dialog')
  await dialog.getByText('List', { exact: true }).click()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(chart).toHaveCount(0)
  await expect(page.getByTestId('types-list').getByRole('listitem')).toHaveCount(18)
  await page.reload()
  const fireRow = page.getByTestId('types-row-fire')
  await expect(fireRow).toBeVisible()

  // The Fire entry, then its moves, closed at first, to Flamethrower.
  await fireRow.getByRole('link', { name: 'Fire' }).click()
  await expect(page).toHaveURL(/\/pokedex\/types\/fire$/)
  const fire = page.getByRole('article', { name: 'Fire' })
  await expect(fire.getByRole('heading', { name: 'Fire attacks' })).toBeVisible()
  const moves = fire.getByTestId('pokedex-type-moves')
  await moves.getByRole('button', { name: /Fire moves/ }).click()
  await moves.getByRole('link', { name: /Flamethrower/ }).click()
  await expect(page).toHaveURL(/\/pokedex\/moves\/flamethrower$/)

  // Calculator: the picker in a panel, and the chart only on request.
  await page.goto('/pokedex/types')
  await page.getByRole('button', { name: 'Display options for Types' }).click()
  await dialog.getByText('Calculator', { exact: true }).click()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByTestId('types-list')).toHaveCount(0)
  await expect(chart).toHaveCount(0)
  await page.getByRole('button', { name: 'Show the whole type chart' }).click()
  await expect(chart).toBeVisible()
})

test('go from Incineroar to Fake Out and Intimidate in the Pokédex, and find moves, items and abilities', async ({
  page,
}) => {
  await signUp(page, 'pokedex-entries')
  await page.goto('/pokedex/species/incineroar')
  const incineroar = page.getByRole('article', { name: 'Incineroar' })

  // Through "Moves it can learn", closed at first, to Fake Out.
  const learnset = incineroar.getByTestId('pokedex-learnset')
  await expect(learnset.getByRole('link', { name: 'Fake Out' })).toHaveCount(0)
  await learnset.getByRole('button', { name: /Moves it can learn/ }).click()
  await learnset.getByRole('link', { name: 'Fake Out' }).click()
  await expect(page).toHaveURL(/\/pokedex\/moves\/fakeout$/)
  const fakeOut = page.getByRole('article', { name: 'Fake Out' })
  await expect(fakeOut.getByTestId('pokedex-move-numbers')).toContainText(/PP\s*12/)
  await expect(fakeOut).toContainText('Priority +3')
  const learners = fakeOut.getByTestId('pokedex-learners')
  // How many learn it is the data's to say, so the list is checked against the button's count.
  const show = learners.getByRole('button', { name: /^Pokémon that learn it \(\d+\)$/ })
  const count = Number(/\d+/.exec(await show.innerText())?.[0])
  await show.click()
  await expect(learners.getByRole('link')).toHaveCount(count)

  // Back at Incineroar, its ability opens its entry.
  await learners.getByRole('link', { name: 'Incineroar' }).click()
  await incineroar
    .getByTestId('pokedex-abilities')
    .getByRole('link', { name: 'Intimidate' })
    .click()
  await expect(page).toHaveURL(/\/pokedex\/abilities\/intimidate$/)
  const intimidate = page.getByRole('article', { name: 'Intimidate' })
  await expect(
    intimidate.getByTestId('pokedex-holders').getByRole('link', { name: 'Incineroar' }),
  ).toBeVisible()

  // The Moves and Items tabs, with their filters.
  await page.goto('/pokedex')
  await page.getByRole('tab', { name: 'Moves' }).click()
  await page.getByRole('searchbox', { name: 'Find a move' }).fill('heat')
  await page
    .getByRole('group', { name: 'Filter by category' })
    .getByRole('button', { name: 'Status' })
    .click()
  await expect(page.getByTestId('list-no-matches')).toBeVisible()
  await page
    .getByRole('group', { name: 'Filter by category' })
    .getByRole('button', { name: 'Special' })
    .click()
  await expect(
    page.getByTestId('pokedex-moves-list').getByRole('link', { name: /Heat Wave/ }),
  ).toBeVisible()

  await page.getByRole('tab', { name: 'Items' }).click()
  await page.getByRole('button', { name: 'Mega Stone' }).click()
  await page.getByRole('searchbox', { name: 'Find an item' }).fill('Charizardite X')
  await page.getByTestId('pokedex-items-list').getByRole('link', { name: 'Charizardite X' }).click()
  await expect(page).toHaveURL(/\/pokedex\/items\/charizarditex$/)
  await page.getByTestId('pokedex-mega').click()
  await expect(page).toHaveURL(/\/pokedex\/species\/charizardmegax$/)
})

test.describe('Short cards', () => {
  // A phone has a touch screen and no hover, so a tap on a name, styled as a link, opens its card
  // instead; Type icons, which have no name to underline, keep an ⓘ (DEV-427).
  // Playwright reads a fixture's dependencies from its first argument, so it must be a pattern.
  // eslint-disable-next-line no-empty-pattern
  test.use({ hasTouch: async ({}, use, testInfo) => use(testInfo.project.name === 'phone') })

  test("a build card's moves, items, abilities and Type icons show their Short cards, also with no signal", async ({
    page,
  }) => {
    const touch = test.info().project.name === 'phone'
    await signUp(page, 'short-cards')
    await page.goto('/teams/new/paste')
    await expect(page.getByRole('heading', { name: 'Import a Team' })).toBeVisible()
    await page.getByLabel('Name', { exact: true }).fill('Short cards Team')
    await page.getByLabel('Paste', { exact: true }).fill(PASTE)
    await page.getByRole('button', { name: 'Save Team' }).click()
    await expect(page).toHaveURL(/\/teams\/[0-9a-f-]{36}$/)
    const builds = page.getByTestId('pokemon-build')
    await expect(builds).toHaveCount(6)

    // Hovering a name opens its card; on a phone, tapping the name does, with no ⓘ after it.
    const open = async (build: string, name: string, label: string) => {
      const card = builds.filter({ hasText: build })
      if (touch) {
        const trigger = card.getByRole('button', { name: label, exact: true })
        await expect(trigger).toHaveText(name)
        await trigger.tap()
      } else await card.getByText(name, { exact: true }).hover()
    }
    const close = async () => {
      if (touch) await page.keyboard.press('Escape')
      else await page.mouse.move(0, 0)
    }
    const shows = async () => {
      await open('Sneasler', 'Fake Out', 'Fake Out details')
      const fakeOut = page.getByTestId('short-card-moves')
      await expect(fakeOut.getByTestId('short-card-move-numbers')).toHaveText(
        /Physical\s*Power 40\s*Accuracy 100%\s*12 PP\s*Priority \+3/,
      )
      await expect(fakeOut.getByRole('link', { name: 'Pokédex entry →' })).toHaveAttribute(
        'href',
        '/pokedex/moves/fakeout',
      )
      // With its details there, the card says nothing about waiting for them.
      await expect(fakeOut).toContainText('Hits first.')
      await expect(fakeOut).not.toContainText('The details load once')
      await close()
      await expect(fakeOut).toBeHidden()

      await open('Garchomp', 'Choice Scarf', 'Choice Scarf details')
      await expect(page.getByTestId('short-card-items')).toContainText('Choice Scarf')
      await close()
      await expect(page.getByTestId('short-card-items')).toBeHidden()

      // Garchomp's Type icons show its Type matchups: 4× from Ice.
      const garchomp = builds.filter({ hasText: 'Garchomp' })
      if (touch) await garchomp.getByRole('button', { name: "Garchomp's Type matchups" }).tap()
      else await garchomp.getByTestId('build-types').getByRole('img').first().hover()
      const matchups = page.getByTestId('short-card-types')
      await expect(matchups).toContainText('Damage taken')
      await expect(
        matchups.locator('[data-multiplier="4"]').getByRole('img', { name: 'Ice' }),
      ).toBeVisible()
      await close()
      await expect(matchups).toBeHidden()
    }
    await shows()

    // Only one card is open at a time: opening another closes the first (MYVGC-938).
    const moves = page.getByTestId('short-card-moves')
    const items = page.getByTestId('short-card-items')
    if (touch) {
      // Safari on a phone doesn't focus a tapped button, unlike Chromium, where moving the focus
      // alone would close the first card.
      await page.evaluate(() =>
        document.addEventListener('mousedown', (event) => event.preventDefault(), true),
      )
      await open('Sneasler', 'Fake Out', 'Fake Out details')
      await expect(moves).toBeVisible()
      await open('Garchomp', 'Choice Scarf', 'Choice Scarf details')
      await expect(items).toBeVisible()
      await expect(moves).toBeHidden()
      await builds
        .filter({ hasText: 'Garchomp' })
        .getByRole('button', { name: "Garchomp's Type matchups" })
        .tap()
      await expect(page.getByTestId('short-card-types')).toBeVisible()
      await expect(items).toBeHidden()
      // A tap anywhere else still closes it.
      await page.getByRole('heading', { name: 'Short cards Team' }).tap()
      await expect(page.getByTestId('short-card-types')).toBeHidden()
    } else {
      // A card opened from the keyboard closes when the mouse opens another.
      await builds.filter({ hasText: 'Sneasler' }).getByText('Fake Out', { exact: true }).focus()
      await expect(moves).toBeVisible()
      await open('Garchomp', 'Choice Scarf', 'Choice Scarf details')
      await expect(items).toBeVisible()
      await expect(moves).toBeHidden()
      await close()
      await expect(items).toBeHidden()
    }

    // With no signal, after a reload, the cards come from the device.
    await goOffline(page)
    await page.reload()
    await expect(builds).toHaveCount(6)
    await shows()
    await page.context().setOffline(false)
  })

  test("the Pokédex's move, item and ability rows show their Short cards and still open their entries", async ({
    page,
  }) => {
    const touch = test.info().project.name === 'phone'
    await signUp(page, 'pokedex-short-cards')

    for (const { tab, kind, search, name, id } of [
      { tab: 'Moves', kind: 'moves', search: 'Find a move', name: 'Fake Out', id: 'fakeout' },
      {
        tab: 'Items',
        kind: 'items',
        search: 'Find an item',
        name: 'Choice Scarf',
        id: 'choicescarf',
      },
      {
        tab: 'Abilities',
        kind: 'abilities',
        search: 'Find an ability',
        name: 'Intimidate',
        id: 'intimidate',
      },
    ]) {
      await page.goto('/pokedex')
      await page.getByRole('tab', { name: tab }).click()
      await page.getByLabel(search).fill(name)
      const row = page
        .getByTestId(`pokedex-${kind}-list`)
        .locator(`a[href="/pokedex/${kind}/${id}"]`)

      // Hovering the row opens its card; on a phone, the ⓘ beside the row does.
      if (touch) await page.getByRole('button', { name: `${name} details`, exact: true }).tap()
      else await row.hover()
      const card = page.getByTestId(`short-card-${kind}`)
      await expect(card).toContainText(name)
      if (touch) await page.keyboard.press('Escape')
      else await page.mouse.move(0, 0)
      await expect(card).toBeHidden()

      await row.click()
      await expect(page).toHaveURL(new RegExp(`/pokedex/${kind}/${id}$`))
    }
  })

  test("on a phone, a picker's details pane shows only once the User types or moves to an option", async ({
    page,
  }) => {
    const touch = test.info().project.name === 'phone'
    await signUp(page, 'picker-pane')
    await page.goto('/teams/new/build')
    await page.getByRole('button', { name: 'Add a Pokémon' }).first().click()
    await page.getByRole('combobox', { name: 'Species' }).fill('Incineroar')
    await page
      .getByRole('option')
      .filter({ has: page.getByText('Incineroar', { exact: true }) })
      .click()
    const move = page.getByRole('combobox', { name: 'Move 1' })
    const pane = page.getByTestId('picker-details')

    // A desktop shows the pane as soon as the list opens; a phone keeps the room for options.
    await move.click()
    await expect(page.getByRole('listbox').getByRole('option').first()).toBeVisible()
    await expect(pane).toBeVisible({ visible: !touch })

    await move.press('ArrowDown')
    await expect(pane).toBeVisible()

    // Closing the list forgets the move.
    await move.press('Escape')
    await move.blur()
    await move.click()
    await expect(page.getByRole('listbox').getByRole('option').first()).toBeVisible()
    await expect(pane).toBeVisible({ visible: !touch })

    await move.fill('Fake Out')
    await expect(pane).toContainText('Hits first. First turn out only. 100% flinch chance.')
    await expect(pane).not.toContainText('The details load once')
  })

  test("Teams' Details style changes its build cards and pickers, leaves Opponents' alone and stays after a reload", async ({
    page,
  }) => {
    const touch = test.info().project.name === 'phone'
    await signUp(page, 'details-style')
    await page.goto('/teams/new/paste')
    await expect(page.getByRole('heading', { name: 'Import a Team' })).toBeVisible()
    await page.getByLabel('Name', { exact: true }).fill('Details style Team')
    await page.getByLabel('Paste', { exact: true }).fill(PASTE)
    await page.getByRole('button', { name: 'Save Team' }).click()
    await expect(page).toHaveURL(/\/teams\/[0-9a-f-]{36}$/)
    const builds = page.getByTestId('pokemon-build')
    await expect(builds).toHaveCount(6)
    const sneasler = builds.filter({ hasText: 'Sneasler' })
    const fakeOutDesc = 'Hits first. First turn out only. 100% flinch chance.'

    const pickDetailsStyle = async (where: 'Teams' | 'Opponents', style: string) => {
      await page.getByRole('button', { name: `Display options for ${where}` }).click()
      const dialog = page.getByRole('dialog', { name: `Display options for ${where}` })
      await dialog.getByRole('group', { name: 'Details' }).getByText(style, { exact: true }).click()
      await dialog.getByRole('button', { name: 'Close' }).click()
      await expect(dialog).toBeHidden()
    }

    // Inline: one Details button per card shows the details inside it, with no ⓘ per name.
    await pickDetailsStyle('Teams', 'Inline')
    await expect(sneasler.getByText(fakeOutDesc)).toBeHidden()
    await sneasler.getByRole('button', { name: 'Details' }).click()
    await expect(sneasler.getByText(fakeOutDesc)).toBeVisible()
    await expect(sneasler.getByTestId('build-inline-details')).toContainText('Damage taken')
    await expect(builds.getByTestId('short-card-info')).toHaveCount(0)
    await expect(sneasler.getByRole('button', { name: 'Fake Out details' })).toHaveCount(0)

    // Full card: names link to their Pokédex entries; the card adds target and contact. On a
    // phone a tap on the name opens the card in a sheet, which links to the entry instead.
    await pickDetailsStyle('Teams', 'Full card')
    const showsFullCard = async () => {
      if (touch) {
        const name = sneasler.getByRole('button', { name: 'Fake Out details' })
        await expect(name).toHaveText('Fake Out')
        await name.tap()
      } else {
        await expect(sneasler.getByRole('link', { name: 'Fake Out' })).toHaveAttribute(
          'href',
          '/pokedex/moves/fakeout',
        )
        await sneasler.getByRole('link', { name: 'Fake Out' }).hover()
      }
      const card = touch
        ? page.getByTestId('full-card-sheet')
        : page.getByTestId('short-card-moves')
      await expect(card).toContainText('One adjacent Pokémon · Makes contact')
      // On a phone the sheet links to the entry; with a mouse, the name already does.
      if (touch) {
        await expect(card.getByRole('link', { name: 'Pokédex entry →' })).toBeVisible()
        await page.keyboard.press('Escape')
      } else await page.mouse.move(0, 0)
      await expect(card).toBeHidden()
    }
    await showsFullCard()
    await page.reload()
    await expect(builds).toHaveCount(6)
    await showsFullCard()

    // Opponents keeps its own Details style: Short card until picked.
    await openArea(page, 'Opponents')
    await page.getByRole('button', { name: 'Display options for Opponents' }).click()
    await expect(
      page
        .getByRole('dialog', { name: 'Display options for Opponents' })
        .getByRole('group', { name: 'Details' })
        .getByRole('radio', { name: /Short card/ }),
    ).toBeChecked()
    await page.keyboard.press('Escape')

    // The build editor's pickers follow Teams' Details style too. Inline: each option shows its
    // short description under its name.
    await page.goto('/teams/new/build')
    await pickDetailsStyle('Teams', 'Inline')
    await page.getByRole('button', { name: 'Add a Pokémon' }).first().click()
    await page.getByRole('combobox', { name: 'Species' }).fill('Incineroar')
    await page
      .getByRole('option')
      .filter({ has: page.getByText('Incineroar', { exact: true }) })
      .click()
    await page.getByRole('combobox', { name: 'Move 1' }).fill('Fake Out')
    await expect(
      page.getByRole('option').filter({ has: page.getByText('Fake Out', { exact: true }) }),
    ).toContainText(fakeOutDesc)
    const fakeOut = page.getByRole('option', { name: 'Normal Fake Out', exact: true })
    await expect(fakeOut).toHaveAccessibleDescription(fakeOutDesc)

    // Full card on a phone: an ⓘ beside each option, not inside it, shows the description.
    if (touch) {
      // The open build covers Display options, so the Style is picked before a new one.
      await page.goto('/teams/new/build')
      await pickDetailsStyle('Teams', 'Full card')
      await page.getByRole('button', { name: 'Add a Pokémon' }).first().click()
      await page.getByRole('combobox', { name: 'Species' }).fill('Incineroar')
      await page
        .getByRole('option')
        .filter({ has: page.getByText('Incineroar', { exact: true }) })
        .click()
      await page.getByRole('combobox', { name: 'Move 1' }).fill('Fake Out')
      await expect(fakeOut).toHaveAccessibleDescription(fakeOutDesc)
      await expect(fakeOut.getByRole('button')).toHaveCount(0)
      await expect(fakeOut).not.toContainText(fakeOutDesc)
      await page.getByRole('button', { name: 'Fake Out details' }).tap()
      await expect(fakeOut).toContainText(fakeOutDesc)
      await expect(fakeOut).toHaveAccessibleName('Normal Fake Out')
      await expect(fakeOut).toHaveAccessibleDescription(fakeOutDesc)
    }

    // Full card with a mouse: the card sits beside the list. In a window with no room on either
    // side, the Short card pane at the bottom of the list shows instead, so nothing covers it.
    if (!touch) {
      const sideCard = page.getByTestId('picker-full-card')
      const pane = page.getByTestId('picker-details')
      const openMovePicker = async () => {
        // The editor's layout follows the window's width, so each width starts a new build.
        await page.goto('/teams/new/build')
        await page.getByRole('button', { name: 'Add a Pokémon' }).first().click()
        await page.getByRole('combobox', { name: 'Species' }).fill('Incineroar')
        await page
          .getByRole('option')
          .filter({ has: page.getByText('Incineroar', { exact: true }) })
          .click()
        await page.getByRole('combobox', { name: 'Move 1' }).fill('Fake Out')
      }
      await pickDetailsStyle('Teams', 'Full card')
      await openMovePicker()
      await expect(sideCard).toContainText('Fake Out')
      await expect(pane).toBeHidden()

      await page.setViewportSize({ width: 700, height: 800 })
      await openMovePicker()
      await expect(pane).toContainText(fakeOutDesc)
      await expect(pane).not.toContainText('The details load once')
      await expect(sideCard).toBeHidden()
    }
  })
})

test('upload a Teamsheet to a Tournament: a new Team, a matching sheet, a different one', async ({
  page,
}, testInfo) => {
  await signUp(page, 'smoke-teamsheet')

  // A second Team from a paste, and its Teamsheet downloaded: a sheet that differs from the first.
  await page.goto('/teams/new/paste')
  await page.getByLabel('Name', { exact: true }).fill('Paste Team')
  await page.getByLabel('Regulation').selectOption('M-B')
  await page.getByLabel('Paste', { exact: true }).fill(PASTE)
  await page.getByRole('button', { name: 'Save Team' }).click()
  await expect(page.getByTestId('team-name')).toHaveText('Paste Team')
  const differentSheet = testInfo.outputPath('paste-team-teamsheet.pdf')
  const pasteDownload = page.waitForEvent('download')
  await page.getByTestId('export-teamsheet').click()
  await page.getByTestId('export-teamsheet-submit').click()
  await (await pasteDownload).saveAs(differentSheet)

  await createTournament(page, 'Teamsheet Regional')
  const upload = page.getByTestId('teamsheet-upload')
  const card = page.getByTestId('tournament-teamsheet')

  // No Team yet: Upload is offered and Download isn't. There is no stored file, View, Replace or
  // Delete (ADR 49).
  await expect(card).toContainText('No Team linked yet.')
  await expect(card.getByRole('button', { name: 'Upload Teamsheet' })).toBeEnabled()
  await expect(card.getByRole('button', { name: 'Download Teamsheet' })).toBeDisabled()
  await expect(card.getByRole('button', { name: /View|Replace|Delete/ })).toHaveCount(0)

  // A file that isn't a Teamsheet is refused with the reader's message, and nothing changes.
  await upload.setInputFiles({
    name: 'not-a-teamsheet.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('This is not a PDF.'),
  })
  await expect(page.getByTestId('teamsheet-failure')).toContainText('Nothing was changed.')

  // A Teamsheet opens as a draft Team to review, and Cancel changes nothing.
  await upload.setInputFiles(TEAMSHEET)
  await expect(page.getByRole('heading', { name: 'Review the uploaded Teamsheet' })).toBeVisible()
  await expect(page.getByTestId('teamsheet-draft-notice')).toContainText(
    'Saving this gives this Tournament a Team',
  )
  // The sheet's box holds a Replica Team ID, so the Team is named after the Tournament.
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Teamsheet Regional Team')
  await expect(page.getByLabel('Replica Team ID')).toHaveValue('9TCG84KWXK')
  await expect(page.getByTestId('build-slot')).toHaveCount(6)
  await page.getByRole('link', { name: 'Cancel' }).click()
  await page
    .getByRole('alertdialog', { name: 'Discard changes?' })
    .getByRole('button', { name: 'Discard changes' })
    .click()
  await expect(page.getByTestId('tournament-name')).toHaveText('Teamsheet Regional')
  await expect(card).toContainText('No Team linked yet.')

  // The draft isn't kept: a reload on its page, which loses it, goes back to the Tournament.
  await upload.setInputFiles(TEAMSHEET)
  await expect(page.getByRole('heading', { name: 'Review the uploaded Teamsheet' })).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('tournament-name')).toHaveText('Teamsheet Regional')

  // Saving makes a Team and links it, and returns to the Tournament.
  await upload.setInputFiles(TEAMSHEET)
  await page.getByRole('button', { name: 'Save and link to Tournament' }).click()
  await expect(page).toHaveURL(/\/tournaments\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('team-snapshot-name')).toHaveText('Teamsheet Regional Team')

  // Download that Team's Teamsheet, and upload it back: it matches the Team, nothing changes.
  const download = page.waitForEvent('download')
  await card.getByRole('button', { name: 'Download Teamsheet' }).click()
  await page.getByTestId('export-teamsheet-submit').click()
  const sameSheet = testInfo.outputPath('same-teamsheet.pdf')
  await (await download).saveAs(sameSheet)
  await upload.setInputFiles(sameSheet)
  await expect(page.getByTestId('teamsheet-matches')).toHaveText(
    'This Teamsheet matches the Team on this Tournament. Nothing changed.',
  )
  await expect(page.getByTestId('team-snapshot-name')).toHaveText('Teamsheet Regional Team')

  // A different sheet replaces the Team on the Tournament. The old Team stays in Teams.
  await upload.setInputFiles(differentSheet)
  await expect(page.getByTestId('teamsheet-draft-notice')).toContainText(
    'Saving this replaces the Team on this Tournament',
  )
  await page.getByRole('button', { name: 'Save and link to Tournament' }).click()
  await expect(page).toHaveURL(/\/tournaments\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('team-snapshot-name')).toHaveText('Paste Team')
  await page.goto('/teams')
  await expect(page.getByTestId('teams-list')).toContainText('Teamsheet Regional Team')
  await expect(page.getByTestId('teams-list')).toContainText('Paste Team')
})

test('the chosen List style survives a reload, and changes with no signal too', async ({
  page,
}) => {
  await signUp(page, 'smoke-list-style')

  await page.goto('/opponents')
  await page.getByRole('button', { name: 'New', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Ash Ketchum')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByTestId('opponent-name')).toHaveText('Ash Ketchum')

  await page.goto('/opponents')
  const listStyle = page.getByRole('radiogroup', { name: 'List style' })
  const list = page.getByTestId('opponents-list')
  await expect(listStyle.getByRole('radio', { name: 'Compact' })).toBeChecked()
  await expect(list.getByRole('heading')).toHaveCount(0)

  const saved = page.waitForResponse(
    (res) => res.url().endsWith('/api/account/list-styles') && res.request().method() === 'PUT',
  )
  await listStyle.getByTitle('Grouped').click()
  expect((await saved).ok()).toBe(true)
  await expect(list.getByRole('heading', { name: 'A' })).toBeVisible()

  await page.reload()
  await expect(listStyle.getByRole('radio', { name: 'Grouped' })).toBeChecked()
  await expect(list.getByRole('heading', { name: 'A' })).toBeVisible()
  await expect(list).toContainText('Ash Ketchum')

  // Search tolerates a typo, and the Grouped headings drop away while searching.
  const search = page.getByRole('searchbox', { name: 'Search Opponents' })
  await search.fill('Ash Kecthum')
  await expect(list).toContainText('Ash Ketchum')
  await expect(list.getByRole('heading')).toHaveCount(0)
  await search.fill('Misty')
  await expect(page.getByText('No Opponents match “Misty”.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(search).toHaveValue('')
  await expect(list.getByRole('heading', { name: 'A' })).toBeVisible()

  // Offline, the List style still changes at once, and is sent when the signal returns (DEV-205).
  await goOffline(page)
  await listStyle.getByTitle('Compact').click()
  await expect(listStyle.getByRole('radio', { name: 'Compact' })).toBeChecked()
  await expect(list.getByRole('heading')).toHaveCount(0)
  await expect(page.getByTestId('sync-bar')).toContainText('1 change saved on this device')
  await page.context().setOffline(false)
  await expect(page.getByTestId('sync-bar')).toContainText('1 change sent')
  await page.reload()
  await expect(listStyle.getByRole('radio', { name: 'Compact' })).toBeChecked()
})

test('the chosen palette and mode survive a reload, also before logging in', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  const html = page.locator('html')
  // A device with nothing stored is in Red vs blue.
  await expect(html).toHaveAttribute('data-palette', 'red-blue')
  const picker = page.getByRole('combobox', { name: 'Color scheme' })
  await picker.click()
  await page.getByRole('option', { name: 'Grape' }).click()
  await page.getByRole('radiogroup', { name: 'Mode' }).getByTitle('Dark').click()
  await expect(html).toHaveAttribute('data-palette', 'grape')
  await expect(html).toHaveAttribute('data-mode', 'dark')

  await page.reload()
  await expect(html).toHaveAttribute('data-palette', 'grape')
  await expect(html).toHaveAttribute('data-mode', 'dark')
  await expect(picker).toContainText('Grape')
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked()

  // Logged in, the picker is in the header, or in the Menu drawer on a phone.
  await signUp(page, 'theme')
  await page.goto('/teams')
  if (onPhone()) {
    await expect(picker).toBeHidden()
    await menuButton(page).click()
  }
  await expect(picker).toContainText('Grape')
  await picker.click()
  await page.getByRole('option', { name: 'Ocean' }).click()
  await expect(html).toHaveAttribute('data-palette', 'ocean')
  await page.getByRole('radiogroup', { name: 'Mode' }).getByTitle('Light').click()
  await expect(html).toHaveAttribute('data-mode', 'light')
})

test('a page visited before opens with no signal, and the API never comes from the device', async ({
  context,
  page,
}) => {
  const session = page.waitForResponse((res) => res.url().includes('/api/auth/get-session'))
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  expect((await session).fromServiceWorker()).toBe(false)
  // The service worker has kept the app's files on the device.
  await serviceWorkerReady(page)
  const manifest = await page.request.get('/manifest.webmanifest')
  expect(await manifest.json()).toMatchObject({ name: 'MyVGC', display: 'standalone' })
  await page.close()

  // A cold start with no signal: a new page, as when the app is opened from the home screen.
  await context.setOffline(true)
  const offline = await context.newPage()
  const res = await offline.goto('/tournaments')
  expect(res?.status()).toBe(200)
  expect(res?.fromServiceWorker()).toBe(true)
  await expect(offline.getByText('MyVGC', { exact: true }).first()).toBeVisible()
  // Every Sprite is kept on the device, also one no page has shown yet.
  const sprite = await offline.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const img = new Image()
        img.onload = () => resolve(img.naturalWidth)
        img.onerror = () => resolve(0)
        img.src = '/sprites/garchomp.webp'
      }),
  )
  expect(sprite).toBeGreaterThan(0)
  // With no signal the API can't be reached: the service worker never answers for it.
  const api = await offline.evaluate(() =>
    fetch('/api/health').then(
      () => 'answered',
      () => 'unreachable',
    ),
  )
  expect(api).toBe('unreachable')
  await context.setOffline(false)
})

test('with no signal, the app opens as the last known User with their cached pages', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-offline')
  const user = (await page.getByTestId('current-user').textContent())?.trim()
  await createTournament(page, 'Offline Open')
  await page.goto('/tournaments')
  await expect(page.getByText('Offline Open').first()).toBeVisible()
  await serviceWorkerReady(page)
  // The query cache is saved on the device a moment after it changes.
  const savedCaches = () =>
    page.evaluate(
      () =>
        new Promise<number>((resolve, reject) => {
          const open = indexedDB.open('myvgc')
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const count = open.result.transaction('query-cache').objectStore('query-cache').count()
            count.onsuccess = () => {
              open.result.close()
              resolve(count.result)
            }
          }
        }),
    )
  await expect.poll(savedCaches).toBe(1)
  await page.close()

  // A cold start with no signal: the session check can't reach the server.
  await context.setOffline(true)
  const offline = await context.newPage()
  await offline.goto('/tournaments')
  await expect(offline.getByTestId('current-user')).toHaveText(user ?? '')
  await expect(offline.getByText('Offline Open').first()).toBeVisible()
  await expect(offline.getByText("Can't reach the server")).toHaveCount(0)
  await context.setOffline(false)
})

// The query keys in the User's query cache saved on the device.
const savedQueryKeys = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('myvgc')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const all = open.result.transaction('query-cache').objectStore('query-cache').getAll()
          all.onsuccess = () => {
            open.result.close()
            const caches = all.result as { clientState: { queries: { queryHash: string }[] } }[]
            resolve(caches.flatMap((cache) => cache.clientState.queries.map((q) => q.queryHash)))
          }
        }
      }),
  )

test('a cold start with no signal shows the saved Tournaments and Opponents, also after a reload', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-cold')
  await createTournament(page, 'Cold Open')
  await page.getByRole('link', { name: 'Log Round' }).click()
  await page.getByRole('combobox', { name: 'Opponent' }).fill('Cold Rival')
  await page.getByRole('option', { name: /Add “Cold Rival”/ }).click()
  await page.getByText('Win', { exact: true }).click()
  await page.getByRole('button', { name: 'Log Round' }).click()
  await expect(page.getByTestId('round')).toContainText('Cold Rival')
  await openArea(page, 'Tournaments')
  await expect(page.getByText('Cold Open').first()).toBeVisible()
  await openArea(page, 'Opponents')
  await expect(page.getByTestId('opponents-list')).toContainText('Cold Rival')
  await serviceWorkerReady(page)
  await expect
    .poll(() => savedQueryKeys(page))
    .toEqual(expect.arrayContaining(['["tournaments"]', '["opponents","list"]']))
  await page.close()

  // Offline before the app opens, as when it is launched in Airplane mode (DEV-209). Each list
  // must still show once a fetch would have failed and been retried, which takes over a second.
  await context.setOffline(true)
  const offline = await context.newPage()
  const failed = offline.getByText(/Couldn't load your/)
  await offline.goto('/tournaments')
  await expect(offline.getByText('Cold Open').first()).toBeVisible()
  await offline.waitForTimeout(3000)
  await expect(offline.getByText('Cold Open').first()).toBeVisible()
  await expect(failed).toHaveCount(0)

  await openArea(offline, 'Opponents')
  await expect(offline.getByTestId('opponents-list')).toContainText('Cold Rival')
  await offline.waitForTimeout(3000)
  await expect(offline.getByTestId('opponents-list')).toContainText('Cold Rival')
  await expect(failed).toHaveCount(0)

  // Nothing was forgotten: a reload with no signal still shows both lists.
  await offline.reload()
  await expect(offline.getByTestId('opponents-list')).toContainText('Cold Rival')
  await offline.goto('/tournaments')
  await expect(offline.getByText('Cold Open').first()).toBeVisible()
  await expect(failed).toHaveCount(0)
  await context.setOffline(false)
})

test('when the server can’t be reached on a connected phone, the saved lists stay and are kept', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-venue')
  await createTournament(page, 'Venue Open')
  await page.goto('/tournaments')
  await expect(page.getByText('Venue Open').first()).toBeVisible()
  await serviceWorkerReady(page)
  await expect.poll(() => savedQueryKeys(page)).toContain('["tournaments"]')
  await page.close()

  // Venue Wi-Fi with no internet: the phone says it is online, but every API request fails, so
  // the Tournaments list refetches and fails (DEV-209).
  await context.route('**/api/**', (route) => route.abort('internetdisconnected'))
  const venue = await context.newPage()
  await venue.goto('/tournaments')
  await expect(venue.getByText('Venue Open').first()).toBeVisible()
  await venue.waitForTimeout(3000)
  await expect(venue.getByText('Venue Open').first()).toBeVisible()
  await expect(venue.getByText(/Couldn't load your/)).toHaveCount(0)

  // The failed refetch didn't drop the list from the device: it shows again after a reload.
  await venue.waitForTimeout(1500)
  await venue.reload()
  await expect(venue.getByText('Venue Open').first()).toBeVisible()
  await context.unroute('**/api/**')
})

test('a Round logged with no signal is kept on the phone and sent when the signal returns', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-outbox')
  await createTournament(page, 'Outbox Open')
  // Opened once with a signal, so the Round form has what it needs offline.
  await page.getByRole('link', { name: 'Log Round' }).click()
  await expect(page.getByRole('heading', { name: 'Log a Round' })).toBeVisible()
  await page.goBack()
  await expect(page.getByTestId('tournament-name')).toHaveText('Outbox Open')

  await goOffline(page)
  await page.getByRole('link', { name: 'Log Round' }).click()
  await expect(page.getByRole('heading', { name: 'Log a Round' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Opponent' }).fill('Offline Opponent')
  await page.getByRole('option', { name: /Add “Offline Opponent”/ }).click()
  await page.getByText('Win', { exact: true }).click()
  await page.getByRole('button', { name: 'Log Round' }).click()

  // Shown at once, with the Record, while it waits on the phone.
  await expect(page.getByTestId('record')).toContainText('Swiss 1-0-0')
  await expect(page.getByTestId('round')).toContainText('Offline Opponent')
  // The bar at the bottom counts it, and the Round is marked until the server has it.
  await expect(page.getByTestId('offline')).toBeVisible()
  await expect(page.getByTestId('sync-bar')).toContainText('1 change saved on this device')
  await expect(page.getByTestId('sync-bar')).toContainText('Sent when the signal returns')
  await expect(page.getByTestId('round').getByTestId('sync-mark')).toHaveText('Not synced')

  // Back online, it is sent, the bar says so for a moment, and the server has it.
  await context.setOffline(false)
  await expect(page.getByTestId('sync-bar')).toContainText('1 change sent')
  await expect(page.getByTestId('sync-mark')).toHaveCount(0)
  await expect(page.getByTestId('sync-bar')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('record')).toContainText('Swiss 1-0-0')
  await expect(page.getByTestId('round')).toContainText('Offline Opponent')
})

test('with no signal, the Round form suggests Opponents from the cached list', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-picker')
  await createTournament(page, 'Picker Open')
  await page.getByRole('link', { name: 'Log Round' }).click()
  await page.getByRole('combobox', { name: 'Opponent' }).fill('Cached Rival')
  await page.getByRole('option', { name: /Add “Cached Rival”/ }).click()
  await page.getByText('Win', { exact: true }).click()
  await page.getByRole('button', { name: 'Log Round' }).click()
  await expect(page.getByTestId('round')).toContainText('Cached Rival')
  // Opening the Opponents list caches it on the device.
  await openArea(page, 'Opponents')
  await expect(page.getByTestId('opponents-list')).toContainText('Cached Rival')
  await page.goBack()
  await expect(page.getByTestId('tournament-name')).toHaveText('Picker Open')

  // Offline, navigator.onLine is false: the picker still searches, and finds them (DEV-201).
  await goOffline(page)
  await page.getByRole('link', { name: 'Log Round' }).click()
  await expect(page.getByRole('heading', { name: 'Log a Round' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Opponent' }).fill('Cached')
  await expect(page.getByRole('option', { name: 'Cached Rival', exact: true })).toBeVisible()
  await context.setOffline(false)
})

test('a Tournament created with no signal, and a Round logged in it, are sent when the signal returns', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-outbox-tournament')
  // Opened once with a signal, so the forms have what they need offline.
  await createTournament(page, 'Online Open')
  await page.getByRole('link', { name: 'Log Round' }).click()
  await expect(page.getByRole('heading', { name: 'Log a Round' })).toBeVisible()
  // In the app, not by reloading: the cache reaches the device a moment after it loads.
  await openArea(page, 'Tournaments')
  await expect(page.getByRole('heading', { name: 'Your Tournaments' })).toBeVisible()

  await goOffline(page)
  await page.getByRole('link', { name: 'New', exact: true }).click()
  await submitNewTournament(page, 'Venue Open')

  // Its page opens at once, marked until the server has it, and a Round can be logged in it.
  await expect(page.getByTestId('sync-mark').first()).toHaveText('Not synced')
  await page.getByRole('link', { name: 'Log Round' }).click()
  await expect(page.getByRole('heading', { name: 'Log a Round' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Opponent' }).fill('Venue Opponent')
  await page.getByRole('option', { name: /Add “Venue Opponent”/ }).click()
  await page.getByText('Win', { exact: true }).click()
  await page.getByRole('button', { name: 'Log Round' }).click()
  await expect(page.getByTestId('record')).toContainText('Swiss 1-0-0')
  await expect(page.getByTestId('round').getByTestId('sync-mark')).toHaveText('Not synced')
  await expect(page.getByTestId('sync-bar')).toContainText('2 changes saved on this device')

  // The Tournaments list shows it, marked Not synced.
  await openArea(page, 'Tournaments')
  const row = page.getByTestId('tournaments-list').getByRole('link', { name: /Venue Open/ })
  await expect(row.getByTestId('sync-mark')).toHaveText('Not synced')

  // Back online, the Tournament is sent first, then the Round waiting on it.
  await context.setOffline(false)
  await expect(page.getByTestId('sync-bar')).toContainText('All 2 changes sent')
  await expect(row.getByTestId('sync-mark')).toHaveCount(0)
  await page.reload()
  await row.click()
  await expect(page.getByTestId('tournament-name')).toHaveText('Venue Open')
  await expect(page.getByTestId('record')).toContainText('Swiss 1-0-0')
  await expect(page.getByTestId('round')).toContainText('Venue Opponent')
  await expect(page.getByTestId('sync-mark')).toHaveCount(0)
})

test('a Tournament created and deleted with no signal is never sent', async ({ context, page }) => {
  await signUp(page, 'smoke-outbox-unsent')
  // Opened once with a signal, so the form is on the phone.
  await page.goto('/tournaments/new')
  await expect(page.getByRole('heading', { name: 'New Tournament' })).toBeVisible()
  await openArea(page, 'Tournaments')
  await expect(page.getByRole('heading', { name: 'Your Tournaments' })).toBeVisible()

  await goOffline(page)
  await page.getByRole('link', { name: 'Log your first Tournament' }).click()
  await submitNewTournament(page, 'Never Sent Open')
  await expect(page.getByTestId('sync-bar')).toContainText('1 change saved on this device')

  // Deleting it takes it off the phone: nothing is left to send.
  await page.getByRole('button', { name: 'Delete Tournament' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete Tournament' }).click()
  await expect(page.getByTestId('tournaments-empty')).toBeVisible()
  await expect(page.getByTestId('sync-bar')).toHaveCount(0)

  const sent: string[] = []
  page.on('request', (request) => {
    if (request.method() !== 'GET' && request.url().includes('/api/tournaments'))
      sent.push(request.url())
  })
  await context.setOffline(false)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your Tournaments' })).toBeVisible()
  await expect(page.getByTestId('tournaments-empty')).toBeVisible()
  expect(sent).toEqual([])
})

test('on a first visit, the app says when it is ready to use offline, and never again', async ({
  page,
}) => {
  // Every notice shown, in order, so one that comes and goes quickly on a fast connection is still
  // counted. A reload starts the list afresh.
  await page.addInitScript(() => {
    const shown: string[] = []
    Object.assign(window, { offlineNotices: shown })
    new MutationObserver(() => {
      const text = document.querySelector('[data-testid="offline-ready"]')?.textContent?.trim()
      if (text && shown.at(-1) !== text) shown.push(text)
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
  const shown = () =>
    page.evaluate(() => (window as unknown as { offlineNotices: string[] }).offlineNotices)
  const notice = page.getByTestId('offline-ready')

  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  await skipOnDevServer(page)
  // Busy while the service worker downloads the app's files, then ready (DEV-246). On UAT, over
  // the internet, keeping every file (Sprites and icons included) has taken from about 25 s to
  // about 55 s, so 30 s failed about half its runs there (MYVGC-922).
  await expect(notice).toContainText('Ready to use offline', {
    timeout: sharedClientAddress ? 90_000 : 30_000,
  })
  await serviceWorkerReady(page)
  const notices = await shown()
  expect(notices).toHaveLength(2)
  expect(notices[0]).toContain('Getting ready for offline…')
  expect(notices[1]).toContain('Ready to use offline')
  // Read out politely by screen readers.
  await expect(page.getByTestId('offline-ready-region')).toHaveAttribute('aria-live', 'polite')
  // It closes on its own.
  await expect(notice).toHaveCount(0, { timeout: 15_000 })

  // Neither notice shows again on this device.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  await page.waitForTimeout(3000)
  expect(await shown()).toEqual([])
})

test('on a first visit, pages not opened yet open with no signal once the service worker is ready, with no reload', async ({
  context,
  page,
}) => {
  // The device's first visit: the page loaded before the service worker existed, and every later
  // page is opened by tapping, never loaded anew.
  await signUp(page, 'smoke-first-visit')
  await openArea(page, 'Tournaments')
  await expect(page.getByRole('heading', { name: 'Your Tournaments' })).toBeVisible()
  // Gone after a reload, so the page must open in the page already loaded.
  await page.evaluate(() => Object.assign(window, { firstVisitPage: true }))

  // The New Tournament form and the Tournament page haven't been opened yet, so their code comes
  // from the service worker, which took over this page when it became ready (DEV-245).
  await goOffline(page)
  await page.getByRole('link', { name: 'Log your first Tournament' }).click()
  await submitNewTournament(page, 'First Visit Open')
  expect(await page.evaluate(() => 'firstVisitPage' in window)).toBe(true)
  await context.setOffline(false)
})

test('an Opponent changed and another deleted with no signal are sent when the signal returns', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-outbox-opponent')
  const addOpponent = async (name: string) => {
    await page.goto('/opponents')
    await page.getByRole('button', { name: 'New', exact: true }).click()
    await page.getByLabel('Name', { exact: true }).fill(name)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByTestId('opponent-name')).toHaveText(name)
  }
  await addOpponent('Delete Me')
  await addOpponent('Rename Me')
  const list = page.getByTestId('opponents-list')
  // Each page opened once with a signal, in the app rather than by reloading, so it is on the
  // phone.
  await openArea(page, 'Opponents')
  await list.getByRole('link', { name: /Delete Me/ }).click()
  await expect(page.getByTestId('opponent-name')).toHaveText('Delete Me')
  await openArea(page, 'Opponents')
  await list.getByRole('link', { name: /Rename Me/ }).click()
  await expect(page.getByTestId('opponent-name')).toHaveText('Rename Me')

  await goOffline(page)
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Display name').fill('Renamed Rival')
  await page.getByRole('button', { name: 'Save' }).click()
  // Shown at once, marked until the server has it.
  await expect(page.getByTestId('opponent-name')).toHaveText('Renamed Rival')
  await expect(page.locator('header').getByTestId('sync-mark')).toHaveText('Not synced')

  await openArea(page, 'Opponents')
  const renamed = list.getByRole('link', { name: /Renamed Rival/ })
  await expect(renamed.getByTestId('sync-mark')).toHaveText('Not synced')
  await list.getByRole('link', { name: /Delete Me/ }).click()
  await expect(page.getByTestId('opponent-name')).toHaveText('Delete Me')
  await page.getByRole('button', { name: 'Delete Opponent' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete Opponent' }).click()

  // Still in the list, struck through, until the server has it.
  const deleting = list.getByRole('link', { name: /Delete Me/ })
  await expect(deleting.getByTestId('sync-mark')).toHaveText('Deleting when the signal returns')
  await expect(page.getByTestId('sync-bar')).toContainText('2 changes saved on this device')

  await context.setOffline(false)
  await expect(page.getByTestId('sync-bar')).toContainText('All 2 changes sent')
  await expect(list.getByRole('link', { name: /Delete Me/ })).toHaveCount(0)
  await page.reload()
  await expect(list).toContainText('Renamed Rival')
  await expect(list).not.toContainText('Delete Me')
  await expect(page.getByTestId('sync-mark')).toHaveCount(0)
})

// In the Team builder already on screen: names the Team and adds one Pokémon.
async function startTeam(page: Page, name: string, species: string) {
  await expect(page.getByRole('heading', { name: 'Build a Team' })).toBeVisible()
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByRole('button', { name: 'Add a Pokémon' }).first().click()
  await page.getByRole('combobox', { name: 'Species' }).fill(species)
  await page.getByRole('option', { name: species, exact: true }).click()
  await page.getByRole('button', { name: 'Done' }).click()
}

async function saveTeam(page: Page, name: string) {
  await page.getByRole('button', { name: 'Save Team' }).click()
  await expect(page).toHaveURL(/\/teams\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('team-name')).toHaveText(name)
}

test('a Team built with no signal, and a Tournament set to it, are sent when the signal returns', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-outbox-team')
  await createTournament(page, 'Team Open')
  // Built once with a signal, in the app rather than by reloading, so the Team builder and the
  // names for its pickers are on the phone.
  await openArea(page, 'Teams')
  await page.getByRole('link', { name: 'Add your first Team' }).click()
  await page.getByRole('link', { name: /Build/ }).click()
  await startTeam(page, 'Online Team', 'Garchomp')
  await saveTeam(page, 'Online Team')
  await openArea(page, 'Teams')
  await expect(page.getByRole('heading', { name: 'Your Teams' })).toBeVisible()
  const current = await currentRegulation(page)

  await goOffline(page)
  await page.getByRole('link', { name: 'New', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'No signal' })).toContainText(
    'You can still build a Team',
  )
  await page.getByRole('link', { name: /Build/ }).click()
  await startTeam(page, 'Venue Team', 'Incineroar')
  // In place of the live check, which needs the server.
  await expect(page.getByTestId('legality-note')).toHaveText(
    'No signal. This Team will be checked when it syncs.',
  )
  await saveTeam(page, 'Venue Team')
  // Its page opens at once, marked until the server has it.
  await expect(page.getByTestId('checked-on-sync')).toBeVisible()
  await expect(page.getByTestId('team-pokemon')).toContainText('Incineroar')
  const row = page.getByTestId('teams-list').getByRole('link', { name: /Venue Team/ })
  await openArea(page, 'Teams')
  await expect(row.getByTestId('sync-mark')).toHaveText('Not synced')

  // It can be set as a Tournament's Team, which waits for it.
  await openArea(page, 'Tournaments')
  await page
    .getByTestId('tournaments-list')
    .getByRole('link', { name: /Team Open/ })
    .click()
  await page.getByRole('button', { name: 'Link a Team' }).click()
  // Built with no signal, it starts in the current Regulation the phone last heard of.
  await page
    .getByLabel('Which Team did you bring?')
    .selectOption({ label: `Venue Team (Reg ${current})` })
  await page.getByRole('button', { name: 'Link Team' }).click()
  await expect(page.getByTestId('team-snapshot-name')).toHaveText('Venue Team')
  await expect(page.getByTestId('sync-bar')).toContainText('2 changes saved on this device')

  // Back online, the Team is sent first, then the Tournament waiting on it.
  await context.setOffline(false)
  await expect(page.getByTestId('sync-bar')).toContainText('All 2 changes sent')
  await page.reload()
  await expect(page.getByTestId('team-snapshot-name')).toHaveText('Venue Team')
  await openArea(page, 'Teams')
  await expect(row).toBeVisible()
  await expect(page.getByTestId('sync-mark')).toHaveCount(0)
})

test('a Team built with no signal that the server refuses comes back, to fix in the Team builder', async ({
  context,
  page,
}) => {
  await signUp(page, 'smoke-outbox-team-refused')
  await page.goto('/teams/new/build')
  await startTeam(page, 'Online Team', 'Garchomp')
  await saveTeam(page, 'Online Team')
  // A names list on the phone that the server's data no longer agrees with, as after an update.
  // Found by its prefix, not its key, so bumping the key's version doesn't break this test.
  const namesKeys = await page.evaluate(() =>
    Object.keys(localStorage).filter((key) => key.startsWith('myvgc-names-')),
  )
  expect(namesKeys).toHaveLength(1)
  await page.evaluate((key) => {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null')
    stored.names.species.missingno = 'MissingNo'
    localStorage.setItem(key, JSON.stringify(stored))
  }, namesKeys[0]!)
  await page.goto('/teams/new/build')

  await goOffline(page)
  await startTeam(page, 'Glitch Team', 'MissingNo')
  await saveTeam(page, 'Glitch Team')
  await expect(page.getByTestId('checked-on-sync')).toBeVisible()

  // Checked when it is sent: refused, and kept with the server's message.
  await context.setOffline(false)
  const message = '"missingno" is not a Pokémon in Pokémon Champions.'
  await expect(page.getByTestId('sync-bar')).toContainText("1 change wasn't saved")
  await page.getByTestId('sync-bar').click()
  const change = page.getByTestId('changes-sheet').getByTestId('change')
  await expect(change).toContainText('New Team Glitch Team')
  await expect(change).toContainText(`Not saved: ${message}`)

  // Fix opens the Team builder with the message on the Pokémon build it names.
  await change.getByRole('button', { name: 'Fix' }).click()
  await expect(page.getByRole('heading', { name: 'Fix Team' })).toBeVisible()
  await expect(page.getByTestId('rejected-banner')).toContainText(message)
  await expect(page.getByTestId('build-slot')).toContainText(message)
  await page
    .getByTestId('build-slot')
    .getByRole('button', { name: /MissingNo/ })
    .click()
  await page
    .getByTestId('build-species-choice')
    .getByRole('button', { name: 'Change Species' })
    .click()
  await page.getByRole('combobox', { name: 'Species' }).fill('Incineroar')
  await page.getByRole('option', { name: 'Incineroar', exact: true }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await saveTeam(page, 'Glitch Team')

  await page.reload()
  await expect(page.getByTestId('team-name')).toHaveText('Glitch Team')
  await expect(page.getByTestId('team-pokemon')).toContainText('Incineroar')
  await expect(page.getByTestId('sync-mark')).toHaveCount(0)
})

test('the Settings page shows one section at a time, picked from its menu or the address', async ({
  page,
}) => {
  await signUp(page, 'settings')
  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  const menu = page.getByRole('navigation', { name: 'Settings sections' })
  await expect(menu.getByRole('link')).toHaveText(['Account', 'Player details', 'Your data'])

  // Plain /settings shows Account only, and its address stays as it is.
  await expect(menu.getByRole('link', { name: 'Account' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Account', level: 2 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Player details', level: 2 })).toBeHidden()
  await expect(page).toHaveURL(/\/settings$/)

  // The Release version is a caption at the foot of the menu: "MyVGC 0.3.8", or "Unreleased build"
  // for an image built without a release tag.
  await expect(menu.getByTestId('release-version')).toHaveText(
    /^(MyVGC \d+\.\d+\.\d+(-hotfix\.\d+)?|Unreleased build)( · .+)?$/,
  )

  // The address picks the section too, and the footer stays under it.
  await page.goto('/settings?section=player-details')
  await expect(page.getByRole('heading', { name: 'Player details', level: 2 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Account', level: 2 })).toBeHidden()
  await expect(menu.getByRole('link', { name: 'Player details' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByText('Sprites and icons from')).toBeVisible()

  // The menu swaps the section and puts it in the address.
  await menu.getByRole('link', { name: 'Your data' }).click()
  await expect(page).toHaveURL(/\/settings\?section=your-data$/)
  await expect(page.getByRole('heading', { name: 'Your data', level: 2 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Player details', level: 2 })).toBeHidden()
})

test('an Admin adds a Regulation on the Admin page, and a Team can be in it with no release; a plain User has no Admin page', async ({
  page,
}) => {
  // A plain User: no Admin item in the Account menu or drawer, and /admin goes to the Dashboard.
  await signUp(page, 'plain')
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/dashboard$/)
  await openAccountMenu(page)
  await expect(accountItem(page, 'Settings')).toBeVisible()
  await expect(accountItem(page, 'Admin')).toHaveCount(0)
  await accountItem(page, 'Log out').click()
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()

  // The Admin: the Superadmin, or the first account on a fresh install (see global-setup.ts).
  await page.getByLabel('Email or username').fill(ADMIN.login)
  await page.getByLabel('Password').fill(ADMIN.password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).not.toHaveURL(/\/login/)
  // The Superadmin, who signs in by username, lands on the Admin page.
  if (!ADMIN.login.includes('@')) await expect(page).toHaveURL(/\/admin$/)
  const session = await (await page.request.get('/api/auth/get-session')).json()
  const { role, username } = (session?.user ?? {}) as { role?: string; username?: string }
  test.skip(
    role !== 'admin' && username !== 'superadmin',
    `${ADMIN.login} isn't an Admin: it is one only as the first account on a fresh install. Set SMOKE_SUPERADMIN_COMMAND so the test can set up the Superadmin, or SMOKE_ADMIN_LOGIN and SMOKE_ADMIN_PASSWORD to an Admin's.`,
  )
  await openAccountMenu(page)
  await accountItem(page, 'Admin').click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('heading', { name: 'Admin', level: 1 })).toBeVisible()

  // A name and a far-off start of its own, so the phone and desktop runs don't clash.
  const project = test.info().project.name
  const name = `Smoke ${project} ${Date.now() % 100_000}`
  const year = 2100 + (project === 'phone' ? 0 : 400) + (Math.floor(Date.now() / 1000) % 400)
  const start = `${year}-01-01`
  const regulations = page.getByRole('list', { name: 'Regulations' })
  const row = regulations.getByRole('button', { name: new RegExp(name) })

  await page.getByRole('button', { name: 'Add Regulation' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add Regulation' })
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Start').fill(start)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(row).toContainText('Not checked')

  // A second one starting the same day is refused, with the reason next to its start.
  await page.getByRole('button', { name: 'Add Regulation' }).click()
  await dialog.getByLabel('Name').fill(`${name}b`)
  await dialog.getByLabel('Start').fill(start)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toContainText(`${name} starts on that day too.`)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  // A Team's Regulation picker offers it at once, with no release (ADR 39).
  await page.goto('/teams/new/paste')
  await expect(page.getByRole('heading', { name: 'Import a Team' })).toBeVisible()
  await expect(page.getByLabel('Regulation').locator('option', { hasText: name })).toHaveCount(1)

  // Unused, it can be deleted again.
  await page.goto('/admin')
  await row.click()
  const edit = page.getByRole('dialog', { name: `Edit ${name}` })
  // It asks first: Cancel keeps the entry and its Dialog, Confirm deletes it (DEV-462).
  await edit.getByRole('button', { name: 'Delete' }).click()
  const confirm = page.getByRole('alertdialog', { name: `Delete ${name}?` })
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(confirm).toHaveCount(0)
  await expect(edit).toBeVisible()
  await edit.getByRole('button', { name: 'Delete' }).click()
  await confirm.getByRole('button', { name: 'Delete' }).click()
  await expect(edit).toHaveCount(0)
  await expect(row).toHaveCount(0)
})

// The Splash screen (DEV-495): the name "MyVGC" on its own while the app opens, in the static HTML.
test.describe('Splash screen', () => {
  // One full wave: 4 letters' staggers of 55 ms, then the last hop's 0.4 of the 0.80 s period.
  const FULL_WAVE_MS = 540
  const splash = (page: Page) => page.locator('[data-splash]')
  // The app's own code, held back so nothing can start the app or remove the Splash screen. Its
  // stylesheet still loads, as in a real page load, so the theme's colours apply.
  const APP_SCRIPTS = /\/_nuxt\/.*\.js$/

  // Notes, from before any script of the page runs: whether the Splash screen was in the page when
  // it was parsed, when it was removed, and whether one was ever added again.
  async function watchSplash(page: Page) {
    await page.addInitScript(() => {
      const seen = { atParse: false, removedAt: 0, addedAgain: false }
      ;(window as unknown as { __splashSeen: typeof seen }).__splashSeen = seen
      document.addEventListener('DOMContentLoaded', () => {
        seen.atParse = !!document.querySelector('[data-splash]')
      })
      new MutationObserver((records) => {
        for (const record of records) {
          for (const node of Array.from(record.removedNodes)) {
            if (node instanceof Element && node.matches('[data-splash]')) {
              seen.removedAt = performance.now()
            }
          }
          for (const node of Array.from(record.addedNodes)) {
            if (node instanceof Element && node.matches('[data-splash]') && seen.removedAt > 0) {
              seen.addedAgain = true
            }
          }
        }
      }).observe(document, { childList: true, subtree: true })
    })
  }
  const seenSplash = (page: Page) =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __splashSeen: { atParse: boolean; removedAt: number; addedAgain: boolean }
          }
        ).__splashSeen,
    )

  // The colours of the five letters, and of the theme's text and accent colours, as red, green,
  // blue and alpha. The browser writes the same colour differently while it animates (oklch, then
  // oklab), so each is drawn on a canvas and read back.
  const letterColours = (page: Page) =>
    page.evaluate(() => {
      const canvas = document
        .createElement('canvas')
        .getContext('2d', { willReadFrequently: true })!
      const rgba = (colour: string) => {
        canvas.clearRect(0, 0, 1, 1)
        canvas.fillStyle = colour
        canvas.fillRect(0, 0, 1, 1)
        return canvas.getImageData(0, 0, 1, 1).data.join(',')
      }
      const probe = (name: string) => {
        const el = document.createElement('i')
        el.style.color = `var(${name})`
        document.body.append(el)
        const colour = rgba(getComputedStyle(el).color)
        el.remove()
        return colour
      }
      return {
        text: probe('--foreground'),
        accent: probe('--primary'),
        letters: Array.from(document.querySelectorAll('[data-splash] .splash-name span')).map(
          (span) => rgba(getComputedStyle(span).color),
        ),
      }
    })

  test('shows "MyVGC" on its own in the HTML, before any JavaScript, to a logged-out visitor', async ({
    page,
  }) => {
    // The page as the server sends it, with no script run at all.
    const html = await (await page.request.get('/')).text()
    expect(html).toContain('data-splash')
    expect(html).toContain('aria-label="MyVGC"')

    // And on screen with the app's own code held back, so nothing can have removed it.
    await page.route(APP_SCRIPTS, (route) => route.abort())
    await page.goto('/')
    const status = page.getByRole('status', { name: 'MyVGC' })
    await expect(status).toBeVisible()
    await expect(splash(page)).toHaveCount(1)
    // No text of its own: a locator for the app's "MyVGC" never finds the Splash screen first.
    await expect(page.getByText('MyVGC', { exact: true })).toHaveCount(0)
    // It never blocks a click.
    expect(await splash(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none')
  })

  test('shows while a logged-in User opens the app, and ends when the first page is ready', async ({
    page,
  }) => {
    await signUp(page, 'smoke-splash')
    await watchSplash(page)
    // A slow session check, so the Splash screen can be seen waiting for it.
    await page.route('**/api/auth/get-session', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1000))
      await route.continue()
    })
    await page.goto('/dashboard')
    await expect(splash(page)).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await expect(splash(page)).toHaveCount(0)
    expect((await seenSplash(page)).atParse).toBe(true)
  })

  test('stays for one full wave even when the first page is ready sooner', async ({ page }) => {
    await watchSplash(page)
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
    await expect(splash(page)).toHaveCount(0)
    const removedAt = (await seenSplash(page)).removedAt
    const shownAt = await page.evaluate(
      () => performance.getEntriesByName('splash-shown')[0]?.startTime ?? Infinity,
    )
    expect(removedAt - shownAt).toBeGreaterThanOrEqual(FULL_WAVE_MS)
  })

  test("is gone once the 'Can't reach the server' page takes over", async ({ page }) => {
    // A new device with no last known User, and a server that does not answer the session check.
    await page.route('**/api/auth/get-session', (route) => route.abort('connectionrefused'))
    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: "Can't reach the server" })).toBeVisible()
    await expect(splash(page)).toHaveCount(0)
  })

  test('never shows again when the User moves between pages inside the app, only on a reload', async ({
    page,
  }) => {
    await signUp(page, 'smoke-splash-pages')
    await watchSplash(page)
    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await expect(splash(page)).toHaveCount(0)

    await openArea(page, 'Teams')
    await expect(page).toHaveURL(/\/teams$/)
    await openArea(page, 'Dashboard')
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await expect(splash(page)).toHaveCount(0)
    expect((await seenSplash(page)).addedAgain).toBe(false)

    // A reload is a new page load: it shows once more, then ends.
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    expect((await seenSplash(page)).atParse).toBe(true)
    await expect(splash(page)).toHaveCount(0)
  })

  test('shows on a cold start with no signal, from the files the device kept', async ({
    context,
    page,
  }) => {
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
    await serviceWorkerReady(page)
    await page.close()

    await context.setOffline(true)
    const offline = await context.newPage()
    await watchSplash(offline)
    const res = await offline.goto('/tournaments')
    expect(res?.fromServiceWorker()).toBe(true)
    expect((await seenSplash(offline)).atParse).toBe(true)
    // The first page opens, as the app does with no signal, and the Splash screen leaves.
    await expect(offline.getByText('MyVGC', { exact: true }).first()).toBeVisible()
    await expect(splash(offline)).toHaveCount(0)
    await context.setOffline(false)
  })

  test.describe('when the device prefers reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the name stays still, with no accent letter: whole name in the accent colour on Neutral', async ({
      page,
    }) => {
      await page.addInitScript(() => localStorage.setItem('myvgc-palette', 'neutral'))
      await page.route(APP_SCRIPTS, (route) => route.abort())
      await page.goto('/')
      await expect(splash(page)).toBeVisible()
      const names = await page
        .locator('[data-splash] .splash-name span')
        .evaluateAll((spans) => spans.map((span) => getComputedStyle(span).animationName))
      expect(names).toEqual(['none', 'none', 'none', 'none', 'none'])
      const { accent, letters } = await letterColours(page)
      expect(letters).toEqual(Array(5).fill(accent))
    })

    test('on palettes other than Neutral the whole name is in the text colour', async ({
      page,
    }) => {
      for (const palette of ['pikachu', 'lapras', 'volt']) {
        await page.addInitScript((value) => localStorage.setItem('myvgc-palette', value), palette)
        await page.route(APP_SCRIPTS, (route) => route.abort())
        await page.goto('/')
        await expect(splash(page)).toBeVisible()
        await expect(page.locator('html')).toHaveAttribute('data-palette', palette)
        const { text, accent, letters } = await letterColours(page)
        expect(accent).not.toBe(text)
        expect(letters).toEqual(Array(5).fill(text))
        await page.unroute(APP_SCRIPTS)
        await page.evaluate(() => localStorage.clear())
      }
    })
  })

  test('with motion, one letter at a time is in the accent colour on Pikachu, and all of them on Neutral', async ({
    page,
  }) => {
    const accentCounts = () =>
      page.evaluate(
        () =>
          new Promise<number[]>((resolve) => {
            const counts: number[] = []
            const canvas = document
              .createElement('canvas')
              .getContext('2d', { willReadFrequently: true })!
            const rgba = (colour: string) => {
              canvas.clearRect(0, 0, 1, 1)
              canvas.fillStyle = colour
              canvas.fillRect(0, 0, 1, 1)
              return canvas.getImageData(0, 0, 1, 1).data.join(',')
            }
            const probe = document.createElement('i')
            probe.style.color = 'var(--primary)'
            document.body.append(probe)
            const accent = rgba(getComputedStyle(probe).color)
            probe.remove()
            const start = performance.now()
            const sample = () => {
              const letters = Array.from(
                document.querySelectorAll('[data-splash] .splash-name span'),
              )
              counts.push(letters.filter((l) => rgba(getComputedStyle(l).color) === accent).length)
              if (performance.now() - start < 1800) requestAnimationFrame(sample)
              else resolve(counts)
            }
            requestAnimationFrame(sample)
          }),
      )

    await page.addInitScript(() => localStorage.setItem('myvgc-palette', 'neutral'))
    await page.route(APP_SCRIPTS, (route) => route.abort())
    await page.goto('/')
    await expect(splash(page)).toBeVisible()
    expect(new Set(await accentCounts())).toEqual(new Set([5]))

    await page.evaluate(() => (document.documentElement.dataset.palette = 'pikachu'))
    const counts = await accentCounts()
    expect(Math.max(...counts)).toBe(1)
    expect(counts).toContain(0)
  })
})

test('the main areas sit in a Menu drawer on a phone and in a sidebar on a desktop', async ({
  page,
}) => {
  await signUp(page, 'menu')
  await page.goto('/teams')
  const areas = page.getByRole('navigation', { name: 'Main' })
  if (!onPhone()) {
    await expect(areas.getByRole('link', { name: 'Teams' })).toHaveAttribute('aria-current', 'page')
    await expect(menuButton(page)).toBeHidden()
    return
  }
  await expect(areas).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Account' })).toBeHidden()
  await menuButton(page).click()
  const drawer = page.getByRole('dialog', { name: 'Menu' })
  await expect(areas.getByRole('link')).toHaveText([
    'Dashboard',
    'Tournaments',
    'Teams',
    'Opponents',
    'Statistics',
    'Pokédex',
  ])
  await expect(areas.getByRole('link', { name: 'Teams' })).toHaveAttribute('aria-current', 'page')

  // Escape closes it, back to its button.
  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
  await expect(menuButton(page)).toBeFocused()

  // So does picking a page, even the one already open.
  await openArea(page, 'Teams')
  await expect(drawer).toBeHidden()
  await openArea(page, 'Statistics')
  await expect(page).toHaveURL(/\/statistics$/)
  await expect(drawer).toBeHidden()
})

test('the desktop sidebar folds the Pokédex pages, marks the current one and remembers being collapsed', async ({
  page,
}) => {
  test.skip(onPhone(), 'The sidebar starts at 1280 px.')
  await signUp(page, 'sidebar')
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' })
  const moves = sidebar.getByRole('button', { name: 'Moves', exact: true })
  await expect(moves).toHaveCount(0)
  await sidebar.getByRole('link', { name: 'Pokédex' }).click()
  await moves.click()
  await expect(moves).toHaveAttribute('aria-current', 'page')
  await sidebar.getByRole('link', { name: 'Types' }).click()
  await expect(page).toHaveURL(/\/pokedex\/types$/)
  await expect(sidebar.getByRole('link', { name: 'Types' })).toHaveAttribute('aria-current', 'page')
  await expect(moves).not.toHaveAttribute('aria-current', 'page')

  // Collapsed to a rail of icons, which stays after a reload and keeps the theme and account.
  await sidebar.getByRole('button', { name: 'Hide labels' }).click()
  await expect(moves).toHaveCount(0)
  await page.reload()
  await expect(sidebar.getByRole('link', { name: 'Pokédex' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await sidebar.getByRole('button', { name: 'Theme' }).click()
  await expect(page.getByRole('combobox', { name: 'Color scheme' })).toBeVisible()
  await page.keyboard.press('Escape')
  await sidebar.getByRole('button', { name: 'Account' }).click()
  await expect(page.getByRole('menuitem', { name: 'Log out' })).toBeVisible()
  await page.keyboard.press('Escape')
  await sidebar.getByRole('button', { name: 'Show labels' }).click()
  await expect(moves).toBeVisible()

  // Narrower than 1280 px, the header is back.
  await page.setViewportSize({ width: 1100, height: 800 })
  await expect(sidebar).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
})

test('the desktop Dashboard lists the Tournaments its filters keep', async ({ page }) => {
  test.skip(onPhone(), 'The table starts at 1280 px.')
  await signUp(page, 'dashboard-table')
  await createTournament(page, 'Table Open')
  // The Dashboard counts a Tournament once it has a Round or a Placement.
  await page.getByRole('link', { name: 'Edit details' }).click()
  await page.getByLabel('Placement').fill('3')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('heading', { name: 'Edit Tournament' })).toBeHidden()
  await page.goto('/dashboard?regulation=all')
  const table = page.getByTestId('dashboard-tournaments')
  await expect(table.getByRole('link', { name: 'Table Open' })).toBeVisible()
  await table.getByRole('button', { name: 'Tournament' }).click()
  await expect(table.getByRole('columnheader', { name: 'Tournament' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await page.goto('/dashboard?regulation=all&setting=online')
  await expect(page.getByTestId('dashboard-empty')).toBeVisible()
  await expect(table).toHaveCount(0)
})

test("the iOS shell's tab bar finds the header's links and Menu button", async ({ page }) => {
  test.skip(!onPhone(), 'The tab bar shows on a phone.')
  const tabPaths = [...shellFile('ShellViewController.swift').matchAll(/path: "([^"]+)"/g)].map(
    (match) => match[1]!,
  )
  expect(tabPaths.length).toBeGreaterThan(0)
  await signUp(page, 'ios-shell')

  // Stands in for the native side, keeping what the script last told the tab bar.
  await page.evaluate(() => {
    Object.assign(window, {
      webkit: {
        messageHandlers: {
          shell: { postMessage: (state: unknown) => Object.assign(window, { shellState: state }) },
        },
      },
    })
  })
  await page.evaluate(shellFile('shell.js'))
  const tabBar = () => page.evaluate(() => (window as unknown as { shellState: object }).shellState)
  const openTab = (path: string) =>
    page.evaluate(
      (to) =>
        (window as unknown as { myvgcShell: { open(path: string): void } }).myvgcShell.open(to),
      path,
    )

  await expect.poll(tabBar).toMatchObject({ path: '/dashboard', tabs: true })
  await expect(menuButton(page)).toBeHidden()

  // Each tab, the Dashboard last since it is already open.
  for (const path of [...tabPaths.slice(1), tabPaths[0]!]) {
    await openTab(path)
    await expect(page).toHaveURL((url) => url.pathname === path)
    await expect.poll(tabBar).toMatchObject({ path, tabs: true })
  }

  // More opens the web app's menu, and the bar hides while it is open.
  await page.evaluate(() =>
    (window as unknown as { myvgcShell: { more(): void } }).myvgcShell.more(),
  )
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  await expect.poll(tabBar).toMatchObject({ tabs: false })
  await page.keyboard.press('Escape')
  await expect.poll(tabBar).toMatchObject({ tabs: true })
})
