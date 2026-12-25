// `pnpm screenshots [options] [path [options]]...`: screenshots of pages of the running
// `pnpm preview` (DEV-184), at phone width (375 px) and desktop width (1280 px), logged in as the
// preview User, or as the Superadmin or the plain User with `--as`, or logged out with `--logged-out`
// (MYVGC-710). Each path can be followed by page settings to store before the page loads, such as
// a Sprite style (DEV-198), the dark theme or 2× pixel ratio (DEV-199), and clicks to make first,
// such as opening a dialog (DEV-186), each optionally within a region (DEV-227) or the nth of
// several matches (DEV-232). A step can hover instead, at desktop width, or be taken at one width
// only (DEV-409). Options before the first path apply to every path (DEV-228). `--help` lists them. With no path, the shot is the
// preview User's Team. Each shot starts afresh, so nothing carries over to the next. A shot holds
// the whole page, including any pane that scrolls on its own, once its images have loaded or
// failed; with a dialog open, it holds the window, grown to fit the whole dialog (DEV-234). Both
// widths of a path are taken before either is saved, so a path that fails at one width saves
// neither (DEV-227).
// Writes .preview/screenshots/<page>[-<setting>-<value>...][-dark][-2x][-<step>...]-<width>.png,
// plus <name>.partN.png slices of a shot taller than SLICE image pixels, and prints each path.
// Arguments it refuses exit 64 with the reason printed last, not the usage (DEV-241).
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type Locator, type Page, chromium } from '@playwright/test'
import {
  type Step,
  type Width,
  WIDTHS,
  HELP,
  type Match,
  type PreviewLogins,
  USAGE,
  ambiguousStep,
  loginFor,
  parseShots,
  refusal,
  shotName,
  shotStorage,
  signInRequest,
  stepOption,
  stepsAt,
} from './screenshot-args.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
const outDir = join(root, '.preview/screenshots')

interface PreviewState extends PreviewLogins {
  url: string
  teamPath: string
}

let shots
try {
  shots = parseShots(process.argv.slice(2))
} catch (error) {
  console.error(refusal((error as Error).message))
  process.exit(64)
}
if (shots === HELP) {
  console.log(USAGE)
  process.exit(0)
}

let state: PreviewState
try {
  state = JSON.parse(readFileSync(join(root, '.preview/state.json'), 'utf8'))
} catch {
  console.error('No preview is running in this checkout. Start one with `pnpm preview`.')
  process.exit(1)
}
if (!state.teamPath) {
  console.error('The preview is still starting, or failed to. Run `pnpm preview` again.')
  process.exit(1)
}

/**
 * Shots taller than this, in image pixels, are also saved as slices this tall, which read without
 * shrinking.
 */
const SLICE = 1600

// Saves the shot in `dir`, and slices of it if it's tall. `scale` is the shot's pixel ratio.
async function save(
  page: Page,
  dir: string,
  name: string,
  wholePage: boolean,
  scale: number,
  touch: boolean,
) {
  // Chromium drops touch emulation while it takes a full-page shot, so a phone page would turn
  // back to hover (and lose its underlined names for Short cards, DEV-303, DEV-427). There the
  // window grows to the whole page first instead, and the shot is of the window.
  let fullPage = wholePage
  if (wholePage && touch) {
    const size = page.viewportSize()!
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    if (height > size.height) {
      await page.setViewportSize({ width: size.width, height: Math.min(height, 20_000) })
      await settleImages(page)
    }
    fullPage = false
  }
  const shot = await page.screenshot({
    path: join(dir, `${name}.png`),
    fullPage,
    animations: 'disabled',
  })
  // A PNG's width and height are the big-endian numbers at bytes 16 and 20, in image pixels; a
  // clip is in CSS px.
  if (shot.readUInt32BE(20) <= SLICE) return
  const width = shot.readUInt32BE(16) / scale
  const height = shot.readUInt32BE(20) / scale
  const step = SLICE / scale
  for (let y = 0, part = 1; y < height; y += step, part++) {
    const slice = join(dir, `${name}.part${part}.png`)
    const clip = { x: 0, y, width, height: Math.min(step, height - y) }
    await page.screenshot({ path: slice, fullPage, clip, animations: 'disabled' })
  }
}

// Moves a path's shots from `dir` into the screenshots folder and prints each one. Slices from
// an earlier, taller shot of the same name are removed first.
function keep(dir: string, names: string[]) {
  for (const name of names)
    for (const old of readdirSync(outDir))
      if (old.startsWith(`${name}.part`)) rmSync(join(outDir, old))
  for (const file of readdirSync(dir).sort()) {
    renameSync(join(dir, file), join(outDir, file))
    console.log(join(outDir, file))
  }
}

// The window at each width.
const VIEWPORTS: Record<Width, { width: number; height: number }> = {
  phone: { width: 375, height: 800 },
  desktop: { width: 1280, height: 800 },
}

// Landmarks an unnamed region can be picked by, with `--within <role>`.
const LANDMARKS = [
  'main',
  'navigation',
  'complementary',
  'banner',
  'contentinfo',
  'dialog',
  'search',
]
// Roles a region can be picked by, with `--within <accessible name>`.
const NAMED_REGIONS = [
  ...LANDMARKS,
  'region',
  'form',
  'group',
  'list',
  'listbox',
  'radiogroup',
  'table',
  'tabpanel',
  'alertdialog',
]
type Role = Parameters<Page['getByRole']>[0]

// Waits up to 15 s for any of `kinds` to match, and returns the first that does.
async function firstMatch(page: Page, kinds: Locator[]): Promise<Locator | undefined> {
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    for (const locator of kinds) if ((await locator.count()) > 0) return locator
    await page.waitForTimeout(200)
  }
}

// The one visible region a `--within` names: a landmark by its role, or any region by its
// accessible name.
async function region(page: Page, within: string): Promise<Locator> {
  const kinds = [
    ...(LANDMARKS.includes(within) ? [page.getByRole(within as Role)] : []),
    ...NAMED_REGIONS.map((role) => page.getByRole(role as Role, { name: within, exact: true })),
  ].map((locator) => locator.filter({ visible: true }))
  const found = await firstMatch(page, kinds)
  if (!found) throw new Error(`No region on ${page.url()} is a ${within} or is named "${within}".`)
  const count = await found.count()
  if (count > 1) throw new Error(`${count} regions on ${page.url()} match --within "${within}".`)
  return found
}

// Where each element sits, for telling them apart: its kind, and the landmarks and named regions
// around it, innermost first, as `--within` takes them.
async function describe(elements: Locator): Promise<Match[]> {
  return elements.evaluateAll(
    (nodes, { landmarks, named }) => {
      const byTag: Record<string, string> = {
        main: 'main',
        nav: 'navigation',
        aside: 'complementary',
        dialog: 'dialog',
        ul: 'list',
        ol: 'list',
        table: 'table',
        form: 'form',
        section: 'region',
        a: 'link',
        button: 'button',
        li: 'list item',
      }
      const roleOf = (node: Element) =>
        node.getAttribute('role') ?? byTag[node.tagName.toLowerCase()] ?? node.tagName.toLowerCase()
      const nameOf = (node: Element) => {
        const label = node.getAttribute('aria-label')
        if (label) return label.trim()
        const ids = node.getAttribute('aria-labelledby') ?? ''
        return ids
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
          .join(' ')
          .trim()
      }
      return nodes.map((node) => {
        const regions: string[] = []
        for (let up = node.parentElement; up; up = up.parentElement) {
          const role = roleOf(up)
          const name = nameOf(up)
          if (name && named.includes(role)) regions.push(name)
          else if (landmarks.includes(role)) regions.push(role)
        }
        const tag = node.tagName.toLowerCase()
        const kind =
          node instanceof HTMLInputElement
            ? `a ${node.type} input`
            : (node.getAttribute('role') ?? byTag[tag] ?? `text in a <${tag}>`)
        return {
          kind: kind.startsWith('text') || kind.startsWith('a ') ? kind : `a ${kind}`,
          regions,
        }
      })
    },
    { landmarks: LANDMARKS, named: NAMED_REGIONS },
  )
}

// The one visible element with this exact text or accessible name, inside the step's region if
// it names one: a button, link, form field, or any other element with that text, in that order.
// Waits for it to appear. When several match, takes the step's `--nth` of them, or else says
// where each is and how to pick it.
async function target(page: Page, step: Step): Promise<Locator> {
  const scope = step.within ? await region(page, step.within) : page
  const { text } = step
  const kinds = [
    scope.getByRole('button', { name: text, exact: true }),
    scope.getByRole('radio', { name: text, exact: true }),
    scope.getByRole('checkbox', { name: text, exact: true }),
    scope.getByRole('link', { name: text, exact: true }),
    scope.getByLabel(text, { exact: true }),
    scope.getByText(text, { exact: true }),
  ].map((locator) => locator.filter({ visible: true }))
  const found = await firstMatch(page, kinds)
  const where = step.within ? ` within ${step.within}` : ''
  if (!found) throw new Error(`Nothing on ${page.url()}${where} has the text or name "${text}".`)
  const count = await found.count()
  if (step.nth) {
    if (step.nth > count)
      throw new Error(
        `--nth ${step.nth} ${stepOption(step)} "${text}"${where}: only ${count} element${count === 1 ? '' : 's'} on ${page.url()} match.`,
      )
    return found.nth(step.nth - 1)
  }
  if (count > 1) throw new Error(ambiguousStep(page.url(), step, await describe(found)))
  return found
}

// The button that opens the Pokémon build in a slot of the Team builder, whatever its species
// (MYVGC-756): the first button in the slot, which holds its name.
async function slotButton(page: Page, step: Step & { build: number }): Promise<Locator> {
  const slots = page.getByTestId('build-slot').filter({ visible: true })
  if (!(await firstMatch(page, [slots])))
    throw new Error(
      `${page.url()} shows no filled slot of the Team builder for --open-build. An open build ` +
        'hides the slots, so give it once a shot, before any step that opens a build.',
    )
  const count = await slots.count()
  if (step.build > count)
    throw new Error(
      `--open-build ${step.build}: the Team on ${page.url()} has only ${count} Pokémon.`,
    )
  return slots
    .nth(step.build - 1)
    .getByRole('button')
    .first()
}

// Long enough for a hover card's open delay (up to 450 ms for a Short card, DEV-303) and its
// fetch.
const HOVER_WAIT = 1_000

// Clicks or hovers the element. A radio or checkbox inside a label is clicked through its label,
// as a User would: the input itself may be visually hidden, as each List style's is behind its
// icon. Returns the element a hover was over, for `hoverAgain`.
async function take(page: Page, step: Step): Promise<Locator | undefined> {
  const element = step.build
    ? await slotButton(page, { ...step, build: step.build })
    : await target(page, step)
  try {
    if (step.hover) {
      await hoverOver(page, element)
      return element
    } else {
      const checkable = await element.evaluate(
        (node) =>
          node instanceof HTMLInputElement && (node.type === 'radio' || node.type === 'checkbox'),
      )
      const label = page.locator('label').filter({ has: element })
      if (checkable && (await label.count()) === 1) await label.click()
      else await element.click()
    }
  } catch (error) {
    // Playwright's message goes on to a long call log; its first line says what went wrong.
    const reason = (error as Error).message.split('\n')[0]
    const doing = step.hover ? 'Hovering' : 'Clicking'
    throw new Error(`${doing} "${step.text}" on ${page.url()} failed: ${reason}`, { cause: error })
  }
  await page.waitForLoadState('networkidle')
}

async function hoverOver(page: Page, element: Locator) {
  await element.hover()
  await page.waitForTimeout(HOVER_WAIT)
  await page.waitForLoadState('networkidle')
}

// Loads every image now, even lazy ones below the fold, and waits until each has loaded or
// failed, and a failed Sprite has become its dashed gap.
async function settleImages(page: Page) {
  await page.evaluate(() => {
    for (const image of Array.from(document.images)) image.loading = 'eager'
  })
  try {
    await page.waitForFunction(() => Array.from(document.images).every((image) => image.complete), {
      timeout: 15_000,
    })
  } catch {
    console.error(`Some images on ${page.url()} were still loading after 15 s.`)
  }
  // A failed image swaps for its gap on the next render.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
}

// On wide screens some pages scroll inside a pane rather than the window, so a full-page shot
// would stop at the window's height. Make the window tall enough for the longest such pane
// within `scope`: the whole page, or an open dialog, whose height is capped at a share of the
// window's, so it takes several rounds to grow to fit (DEV-234).
async function fitScrollingPanes(
  page: Page,
  viewport: { width: number; height: number },
  scope: Locator,
) {
  for (let round = 0; round < 6; round++) {
    const hidden = await scope.evaluate((root) => {
      let most = 0
      for (const element of [root, ...Array.from(root.querySelectorAll('*'))]) {
        const { overflowY } = getComputedStyle(element)
        if (overflowY !== 'auto' && overflowY !== 'scroll') continue
        most = Math.max(most, element.scrollHeight - element.clientHeight)
      }
      return most
    })
    if (hidden <= 1) return
    const size = page.viewportSize() ?? viewport
    await page.setViewportSize({
      width: size.width,
      height: Math.min(size.height + hidden, 20_000),
    })
    await page.waitForTimeout(100)
  }
}

mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch()
// Where the path being taken keeps its shots until both widths are done.
let taking: string | undefined
try {
  for (const shot of shots) {
    const path = shot.path ?? state.teamPath
    // Undefined for a shot taken logged out.
    const login = loginFor(shot.account, state)
    taking = mkdtempSync(join(outDir, '.taking-'))
    const names: string[] = []
    for (const width of WIDTHS) {
      const viewport = VIEWPORTS[width]
      // A fresh context each time, so a Sprite style picked in one shot stays out of the next.
      const context = await browser.newContext({
        baseURL: state.url,
        viewport,
        // A phone has a touch screen and no hover, so names open their Short cards on a tap.
        hasTouch: width === 'phone',
        deviceScaleFactor: shot.double ? 2 : 1,
      })
      try {
        // Logging in through the API sets the session cookie for the pages too.
        if (login) {
          const { path: endpoint, data } = signInRequest(login)
          const answer = await context.request.post(endpoint, {
            data,
            headers: { origin: state.url },
          })
          if (!answer.ok())
            throw new Error(`Logging in as ${login.login} failed: ${answer.status()}`)
        }
        const storage = shotStorage(shot, path, width)
        // Set once, before the first page loads: a later page keeps whatever the clicks changed.
        if (Object.keys(storage).length)
          await context.addInitScript((items) => {
            for (const [key, value] of Object.entries(items))
              if (localStorage.getItem(key) === null) localStorage.setItem(key, value)
          }, storage)
        const page = await context.newPage()
        // The first visit to a page compiles it under `nuxt dev`, which can take a while.
        await page.goto(path, { waitUntil: 'networkidle', timeout: 120_000 })
        // The Splash screen covers the page until the first page is ready and a full wave has run
        // (DEV-495); a shot never shows it.
        await page.locator('[data-splash]').waitFor({ state: 'detached', timeout: 15_000 })
        // The element the mouse is over, when the last step was a hover.
        let hovered: Locator | undefined
        for (const step of stepsAt(shot, width)) hovered = await take(page, step)
        // An open dialog sits over the window, so show the window as the User sees it; a
        // full-page shot would leave a bottom sheet floating partway down the page. The window
        // grows until the dialog's scrolling content fits, so the shot holds the whole dialog
        // (DEV-234).
        const dialogs = page.getByRole('dialog').filter({ visible: true })
        const dialogOpen = (await dialogs.count()) > 0
        await fitScrollingPanes(page, viewport, dialogOpen ? dialogs.last() : page.locator('html'))
        await settleImages(page)
        // Growing the window scrolls a pane back to its top, which moves a hovered element out
        // from under the mouse and closes its card, so hover it again where it now is.
        if (hovered) await hoverOver(page, hovered)
        const name = shotName(shot, path, width)
        await save(page, taking, name, !dialogOpen, shot.double ? 2 : 1, width === 'phone')
        names.push(name)
      } catch (error) {
        const message = `${(error as Error).message}\nAt ${width} width, so no shot of ${path} was saved.`
        throw new Error(message, { cause: error })
      } finally {
        await context.close()
      }
    }
    keep(taking, names)
    rmSync(taking, { recursive: true, force: true })
    taking = undefined
  }
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
} finally {
  if (taking) rmSync(taking, { recursive: true, force: true })
  await browser.close()
}
