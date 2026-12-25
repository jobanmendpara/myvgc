// Reads `pnpm screenshots`'s arguments into shots (DEV-186, DEV-198, DEV-199, DEV-227, DEV-228,
// DEV-232, DEV-241, DEV-409, MYVGC-710),
// names their files, and says whom each signs in as. Kept apart from screenshots.ts so it can be tested without a browser or
// a running preview.
import { createHash } from 'node:crypto'
import {
  DEFAULT_SPRITE_STYLE,
  SPRITE_STYLES,
  SPRITE_STYLES_KEY,
  spritePageOf,
} from '../../apps/web/app/lib/sprites.ts'
import {
  buildCardPageOf,
  DEFAULT_DETAILS_STYLE,
  DEFAULT_MOVE_LAYOUT,
  DEFAULT_TYPE_ICON_STYLE,
  DETAILS_STYLES,
  DETAILS_STYLES_KEY,
  MOVE_LAYOUTS,
  MOVE_LAYOUTS_KEY,
  TYPE_ICON_STYLES,
  TYPE_ICON_STYLES_KEY,
} from '../../apps/web/app/lib/icons.ts'
import {
  DEFAULT_EDITOR_LAYOUT,
  EDITOR_LAYOUT_KEY,
  EDITOR_LAYOUTS,
} from '../../apps/web/app/lib/editor-layout.ts'
import { SUPERADMIN_USERNAME } from '../../apps/web/app/lib/session-check.ts'
import { MODE_KEY } from '../../apps/web/app/lib/theme.ts'
import {
  DEFAULT_TYPES_LAYOUT,
  onTypesPage,
  TYPES_LAYOUT_KEY,
  TYPES_LAYOUTS,
} from '../../apps/web/app/lib/types-layout.ts'

/**
 * A Device setting a page keeps for itself, stored before the page loads as a deep link would
 * find it. Each is an option, `--<flag> <value>`, and is named in the file name of every shot of a
 * page that has it, the default included, so a shot always says which it was taken in. To add one,
 * add an entry here: parsing, `--help`, storage and names follow.
 *
 * A setting that shows at only some widths, such as the Editor layout on a wide screen, says so
 * in `widths`: at another width it is neither stored nor named, and that width's shot is still
 * saved, as the page looks there whatever the setting (DEV-413).
 */
interface PageSetting {
  /** What `--help` and errors call it, such as `Sprite style`. */
  label: string
  values: readonly string[]
  /** What a page shows until the User picks one. */
  fallback: string
  /** Its part of the file name, before the value, such as `sprite`. */
  namePart: string
  /** The page `path` belongs to, or undefined on one without this setting. */
  pageOf(path: string): string | undefined
  /** Puts `value`, for `page`, in what's stored before the page loads. */
  store(storage: Record<string, string>, page: string, value: string): void
  /** The widths at which the page shows it; every width when not given. */
  widths?: readonly Width[]
}

/** The widths every path is taken at, as file names end. */
export const WIDTHS = ['phone', 'desktop'] as const
export type Width = (typeof WIDTHS)[number]

// Whether a setting is stored and named in a shot of `path` at `width`: on its page, at a width
// it shows at.
const appliesTo = (setting: PageSetting, path: string, width: string) =>
  setting.pageOf(path) !== undefined && (setting.widths?.some((one) => one === width) ?? true)

export const PAGE_SETTINGS = {
  'sprite-style': {
    label: 'Sprite style',
    values: SPRITE_STYLES,
    fallback: DEFAULT_SPRITE_STYLE,
    namePart: 'sprite',
    pageOf: spritePageOf,
    store(storage, page, value) {
      storage[SPRITE_STYLES_KEY] = JSON.stringify({ [page]: value })
    },
  },
  'type-icon-style': {
    label: 'Type icon style',
    values: TYPE_ICON_STYLES,
    fallback: DEFAULT_TYPE_ICON_STYLE,
    namePart: 'types',
    pageOf: buildCardPageOf,
    store(storage, page, value) {
      storage[TYPE_ICON_STYLES_KEY] = JSON.stringify({ [page]: value })
    },
  },
  'move-layout': {
    label: 'Move layout',
    values: MOVE_LAYOUTS,
    fallback: DEFAULT_MOVE_LAYOUT,
    namePart: 'moves',
    pageOf: buildCardPageOf,
    store(storage, page, value) {
      storage[MOVE_LAYOUTS_KEY] = JSON.stringify({ [page]: value })
    },
  },
  'details-style': {
    label: 'Details style',
    values: DETAILS_STYLES,
    fallback: DEFAULT_DETAILS_STYLE,
    namePart: 'details',
    pageOf: buildCardPageOf,
    store(storage, page, value) {
      storage[DETAILS_STYLES_KEY] = JSON.stringify({ [page]: value })
    },
  },
  'editor-layout': {
    label: 'Editor layout',
    values: EDITOR_LAYOUTS,
    fallback: DEFAULT_EDITOR_LAYOUT,
    namePart: 'editor',
    // Teams only, and kept as one value for the device, not per page.
    pageOf: (path) => (buildCardPageOf(path) === 'teams' ? 'teams' : undefined),
    store(storage, _page, value) {
      storage[EDITOR_LAYOUT_KEY] = value
    },
    // A phone always edits a Pokémon build in a full-screen sheet (DEV-304).
    widths: ['desktop'],
  },
  'types-layout': {
    label: 'Types layout',
    values: TYPES_LAYOUTS,
    fallback: DEFAULT_TYPES_LAYOUT,
    namePart: 'layout',
    // Only the Types page has one, and it is kept as one value, not per page.
    pageOf: (path) => (onTypesPage(path) ? 'types' : undefined),
    store(storage, _page, value) {
      storage[TYPES_LAYOUT_KEY] = value
    },
  },
} satisfies Record<string, PageSetting>

export type PageSettingFlag = keyof typeof PAGE_SETTINGS
const FLAGS = Object.keys(PAGE_SETTINGS) as PageSettingFlag[]
const settingOf = (flag: PageSettingFlag): PageSetting => PAGE_SETTINGS[flag]

/**
 * A step before the shot, a click or a hover (DEV-409): the element's visible text or accessible
 * name, the region it's in, if given, which of several matches it is, if given, and the one width
 * it's taken at, if only one.
 */
export interface Step {
  text: string
  /** A landmark's role (`main`, `complementary`) or a region's accessible name. */
  within?: string
  /** Counting from 1, in page order, among the elements that match (DEV-232). */
  nth?: number
  /** Hovers rather than clicks; always at desktop width only, since a phone has no hover. */
  hover?: true
  /** Taken at this width only, such as a tap on an ⓘ that a phone alone shows. */
  width?: Width
  /**
   * Opens the Pokémon build in this slot of the Team builder, counting from 1, whatever its
   * species (MYVGC-756). `text` then only says which slot, for errors and file names.
   */
  build?: number
}

/**
 * The options that give a step, each with what it takes; `--within` and `--nth` go before any of
 * them. A phone has a touch screen and no hover, so `--hover` is at desktop width only.
 */
const STEP_OPTIONS: Record<string, Pick<Step, 'hover' | 'width'>> = {
  '--click': {},
  '--phone-click': { width: 'phone' },
  '--desktop-click': { width: 'desktop' },
  '--hover': { hover: true, width: 'desktop' },
}

/** The option that gives `step`, as `--help` and errors name it. */
export const stepOption = (step: Step): string =>
  step.build
    ? '--open-build'
    : step.hover
      ? '--hover'
      : step.width
        ? `--${step.width}-click`
        : '--click'

/** A shot's steps taken at `width`, in order. */
export const stepsAt = (shot: Shot, width: Width): Step[] =>
  shot.steps.filter((step) => !step.width || step.width === width)

/**
 * Whom a shot signs in as, other than the preview User (an Admin, with the seeded data): the
 * Superadmin, who signs in by username, or the plain User (MYVGC-710).
 */
export const ACCOUNTS = ['superadmin', 'plain'] as const
/** Whom a shot signs in as, or `logged-out` for one that doesn't sign in at all. */
export type Account = (typeof ACCOUNTS)[number] | 'logged-out'

/** The option that gives `account`, as `--help` and errors name it. */
const accountOption = (account: Account) =>
  account === 'logged-out' ? '--logged-out' : `--as ${account}`

/** One screenshot: a page, how the device is set up before it loads, and what to do first. */
export interface Shot {
  /** The page's path, such as `/teams`; undefined for the preview User's Team. */
  path?: string
  /** Whom it signs in as; undefined for the preview User. */
  account?: Account
  /** Clicks and hovers, in order. */
  steps: Step[]
  /** Page settings given for this shot; a page without one shows its default. */
  settings: Partial<Record<PageSettingFlag, string>>
  /** In the dark theme, stored as the theme Device setting is. */
  dark?: true
  /** At 2× pixel ratio, as on most phones, so a 1 px line can be judged. */
  double?: true
}

/** `--help`, as a result: print the usage and stop. */
export const HELP = 'help'

export const USAGE = [
  'Usage: pnpm screenshots [options] [path [options]]...',
  '  path                    a page, such as /teams; with no path, the preview User’s Team',
  '',
  'Options before the first path apply to every path. Options after a path apply to it alone, and',
  'a page setting, --as or --logged-out given there replaces the one given before the first path.',
  '  --logged-out            take the shot without signing in, such as of /login or /signup; a page',
  '                          that needs a User sends the browser to /login',
  '  --as <superadmin|plain> sign in as the Superadmin (by username) or the plain User, not the',
  '                          preview User (an Admin, with the seeded data), such as /admin --as',
  '                          superadmin. Needs a path, since the seeded Team is the preview User’s',
  '  --dark                  in the dark theme',
  '  --2x                    at 2× pixel ratio, to judge thin lines',
  '  --click <text>          click the element with that exact text or accessible name before the',
  '                          shot, such as --click "Display options for Teams" --click Badges',
  '  --within <region>       look for the next --click only inside this region: a landmark (main,',
  '                          navigation, dialog) or a region’s accessible name, such as the list',
  '                          pane: --within Teams (or Opponents, Tournaments). At phone width the',
  '                          list pane is there only on the list path itself (/teams), not with a',
  '                          detail open. When several elements match a click, the error names a',
  '                          --within or --nth for each',
  '  --nth <n>               click the nth element, counting from 1 in page order, that matches the',
  '                          next --click, such as one of several identical buttons: --nth 2',
  '                          --click Save. Goes before the --click, with or without --within. On a build page,',
  '                          open a picker with --click "Change Held item" (Change Species, Change',
  '                          Ability, Change Move 1 to 4), then --click "Held item"',
  '  --hover <text>          hover the element with that exact text or accessible name, at desktop',
  '                          width only (a phone has no hover), such as a move’s name to open its',
  '                          Short card. Takes --within and --nth as --click does',
  '  --phone-click <text>    click it at phone width only, and --desktop-click <text> at desktop',
  '                          width only, such as the name a phone taps to open a Short card. Steps',
  '                          run in the order given, each at its widths. A Short card at each width:',
  '                          /teams/<id> --hover "Fake Out" --phone-click "Fake Out details"',
  '  --open-build <n>        open the Pokémon build in slot n (1 to 6) of the Team builder, whatever',
  '                          its species, such as --editor-layout slot-rail /teams/<id>/edit',
  '                          --open-build 1. The Slot rail and Slot strip show only with one open',
  'Page settings, stored before the page loads; every shot of a page that has one names it in',
  'its file name, the default too. Given after one path, give it for every path that has it:',
  ...FLAGS.flatMap((flag) => {
    const { label, values, fallback, widths } = settingOf(flag)
    const line =
      `  --${flag} <value> `.padEnd(26) + `the ${label}: ${values.join(', ')} (default ${fallback})`
    if (!widths) return [line]
    // Its own line, so the line above stays within 100 columns.
    const others = WIDTHS.filter((width) => !widths.includes(width)).join(' and ')
    return [
      line,
      `${' '.repeat(26)}shows at ${widths.join(' and ')} width only; the ${others} shot is saved ` +
        'without it',
    ]
  }),
  '  --help                  print this',
].join('\n')

/** The options of one part of the arguments: before the first path, or after a path. */
interface Part {
  path?: string
  /** Counting from 1, in the order the paths are given; undefined before the first path. */
  position?: number
  account?: Account
  steps: Step[]
  settings: Partial<Record<PageSettingFlag, string>>
  dark?: true
  double?: true
}

/**
 * What a refused run prints: a pointer to `--help`, then the reason, last, so a `| tail` of the
 * output still shows why (DEV-241).
 */
export function refusal(reason: string): string {
  return `pnpm screenshots refused these arguments (--help lists the options):\n${reason}`
}

/** Reads the arguments, or throws an Error whose message says what's wrong. */
export function parseShots(args: string[]): Shot[] | typeof HELP {
  if (args.includes('--help') || args.includes('-h')) return HELP
  const general: Part = { steps: [], settings: {} }
  const paths: Part[] = []
  let part = general
  const where = () => (part.path ? named(part) : 'every path')
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!
    if (arg === '--') continue
    if (arg === '--open-build') {
      const value = args[++i]
      if (value === undefined || !/^[1-6]$/.test(value))
        throw new Error('--open-build needs a slot from 1 to 6, such as --open-build 1.')
      part.steps.push({ text: `Pokémon ${value}`, build: Number(value) })
    } else if (Object.hasOwn(STEP_OPTIONS, arg) || arg === '--within' || arg === '--nth') {
      // `--within` and `--nth`, in either order, go before the step they're for.
      const step: Partial<Step> = {}
      let option = arg
      while (!Object.hasOwn(STEP_OPTIONS, option)) {
        const value = args[++i]
        if (option === '--within') {
          if (step.within !== undefined) throw new Error('--within is given twice for one step.')
          if (value === undefined || value.startsWith('--') || value.trim() === '')
            throw new Error('--within needs the region to look in, such as --within main.')
          step.within = value
        } else {
          if (step.nth !== undefined) throw new Error('--nth is given twice for one step.')
          if (value === undefined || !/^[1-9]\d*$/.test(value))
            throw new Error('--nth needs a whole number from 1, such as --nth 2.')
          step.nth = Number(value)
        }
        const given = `${option} ${value}`
        option = args[++i]!
        if (!Object.hasOwn(STEP_OPTIONS, option) && option !== '--within' && option !== '--nth')
          throw new Error(`${given} needs a --click or --hover right after it.`)
      }
      const text = args[++i]
      if (text === undefined || text.startsWith('--') || text.trim() === '')
        throw new Error(`${option} needs the text of the element, such as ${option} Badges.`)
      part.steps.push({ text, ...step, ...STEP_OPTIONS[option] })
    } else if (arg === '--phone-hover' || arg === '--desktop-hover') {
      throw new Error(
        `There is no ${arg}: a phone has no hover, so --hover is taken at desktop width only. ` +
          'For what a phone taps, use --phone-click.',
      )
    } else if (arg.startsWith('--') && FLAGS.includes(arg.slice(2) as PageSettingFlag)) {
      const flag = arg.slice(2) as PageSettingFlag
      const setting = settingOf(flag)
      const value = args[++i]
      if (!setting.values.some((known) => known === value))
        throw new Error(`${arg} needs one of ${setting.values.join(', ')}.`)
      if (part.path && !setting.pageOf(part.path))
        throw new Error(`${named(part)} has no ${setting.label}, so ${arg} has nothing to set.`)
      if (part.settings[flag])
        throw new Error(`${arg} is given twice for ${where()}; give it once.`)
      part.settings[flag] = value
    } else if (arg === '--logged-out' || arg === '--as') {
      let account: Account
      if (arg === '--as') {
        const value = args[++i]
        const known = ACCOUNTS.find((one) => one === value)
        if (!known)
          throw new Error(`--as needs one of ${ACCOUNTS.join(', ')}, such as --as superadmin.`)
        account = known
      } else account = 'logged-out'
      if (part.account === account)
        throw new Error(`${accountOption(account)} is given twice for ${where()}; give it once.`)
      if (part.account)
        throw new Error(
          `${accountOption(part.account)} and ${accountOption(account)} are both given for ` +
            `${where()}; give one.`,
        )
      part.account = account
    } else if (arg === '--dark' || arg === '--2x') {
      const key = arg === '--dark' ? 'dark' : 'double'
      if (part[key]) throw new Error(`${arg} is given twice for ${where()}; give it once.`)
      part[key] = true
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option ${arg}.`)
    } else if (arg.startsWith('/')) {
      paths.push((part = { path: arg, position: paths.length + 1, steps: [], settings: {} }))
    } else {
      throw new Error(`Give paths that start with /, such as /teams, not ${arg}.`)
    }
  }
  if (!paths.length) {
    // With no path the shot is the preview User's Team, which no one else can see.
    if (general.account)
      throw new Error(
        `${accountOption(general.account)} needs a path, such as ` +
          `${general.account === 'logged-out' ? '/login' : '/admin'}: with no path the shot is ` +
          'the preview User’s Team.',
      )
    return [general]
  }
  const shots = paths.map((own) => withGeneral(general, own))
  for (const flag of FLAGS) checkSetting(flag, general, paths)
  return shots
}

/** A path's shot: the options before the first path, then its own. */
function withGeneral(general: Part, own: Part): Shot {
  const shot: Shot = { path: own.path, steps: [...general.steps, ...own.steps], settings: {} }
  for (const flag of FLAGS) {
    const value = own.settings[flag] ?? general.settings[flag]
    if (value && settingOf(flag).pageOf(own.path!)) shot.settings[flag] = value
  }
  const account = own.account ?? general.account
  if (account) shot.account = account
  if (own.dark || general.dark) shot.dark = true
  if (own.double || general.double) shot.double = true
  return shot
}

// Refuses a page setting that would be lost: given before the first path when no path has it, or
// given after some paths that have it but not others, which would silently show the default.
function checkSetting(flag: PageSettingFlag, general: Part, paths: Part[]) {
  const setting = settingOf(flag)
  const having = paths.filter((own) => setting.pageOf(own.path!))
  if (general.settings[flag]) {
    if (!having.length)
      throw new Error(
        `None of the paths has ${/^[AEIOU]/.test(setting.label) ? 'an' : 'a'} ${setting.label}, ` +
          `so --${flag} has nothing to set.`,
      )
    return
  }
  const without = having.filter((own) => !own.settings[flag])
  const given = having.find((own) => own.settings[flag])
  if (given && without.length)
    throw new Error(
      `--${flag} is given after ${named(given)} but not after ${without.map(named).join(', ')}, ` +
        `which would show the default. Give it before the first path for every path, or after each.`,
    )
}

// A path as errors name it, by position too, so a path given twice can be told apart (DEV-241).
const named = (own: Part) => `path ${own.position} (${own.path})`

/** What to put in the page's localStorage before it loads, for a shot of `path` at `width`. */
export function shotStorage(shot: Shot, path: string, width: string): Record<string, string> {
  const storage: Record<string, string> = {}
  for (const flag of FLAGS) {
    const setting = settingOf(flag)
    const page = setting.pageOf(path)
    const value = shot.settings[flag]
    if (value && page && appliesTo(setting, path, width)) setting.store(storage, page, value)
  }
  if (shot.dark) storage[MODE_KEY] = 'dark'
  return storage
}

/** How a shot signs in: a login from `pnpm preview`'s state file, with its password. */
export interface Login {
  login: string
  password: string
}

/** What `pnpm preview` keeps of whom it seeded, in `.preview/state.json`. */
export interface PreviewLogins {
  /** The preview User's email. */
  email: string
  password: string
  /** Every seeded account; missing in a state file from before DEV-446. */
  logins?: (Login & { label: string })[]
}

/**
 * The login a shot signs in with, or undefined for one taken logged out (MYVGC-710): the preview
 * User's by default, the Superadmin's (the one login that is a username), or the plain User's (the
 * seeded email login that isn't the preview User's). Throws when the preview didn't seed it.
 */
export function loginFor(account: Account | undefined, preview: PreviewLogins): Login | undefined {
  if (account === 'logged-out') return undefined
  if (!account) return { login: preview.email, password: preview.password }
  const found = preview.logins?.find((one) =>
    account === 'superadmin'
      ? one.login === SUPERADMIN_USERNAME
      : one.login.includes('@') && one.login !== preview.email,
  )
  if (!found)
    throw new Error(
      `This preview has no ${account === 'superadmin' ? 'Superadmin' : 'plain User'} login, so ` +
        `--as ${account} can't sign in. It was started before it seeded one: run ` +
        '`pnpm preview:stop`, then `pnpm preview`.',
    )
  return { login: found.login, password: found.password }
}

/**
 * The API call that signs in with `login`, as the login form makes it: by email when the login has
 * an @, and by username otherwise (only the Superadmin has one).
 */
export function signInRequest({ login, password }: Login): {
  path: string
  data: Record<string, string>
} {
  return login.includes('@')
    ? { path: '/api/auth/sign-in/email', data: { email: login, password } }
    : { path: '/api/auth/sign-in/username', data: { username: login, password } }
}

/**
 * Longest file name before the width, past which the name is cut and a hash added. Long enough
 * for a Team's edit page with every page setting named (DEV-413), well within a file system's 255.
 */
export const MAX_NAME = 160

/**
 * The file name for a shot of `path` at a width, without `.png`: the page, then whom it signs in
 * as when that isn't the preview User (`logged-out`, `as-superadmin`, `as-plain`), then each page
 * setting it has (the default when none is given), `dark` and `2x`, then each step taken at that width,
 * then the width, such as `teams-abc-sprite-stacked-tiles-dark-sprite-style-phone`. A step given
 * `--within` adds the region before its text, one given `--nth` adds `nth-<n>`, and a hover adds
 * `hover`. A name too long to keep whole is cut and ends in a hash of the whole shot, so shots
 * never share a file.
 */
export function shotName(shot: Shot, path: string, width: Width): string {
  const slug = (text: string) =>
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  const steps = stepsAt(shot, width)
  const settings = FLAGS.flatMap((flag) => {
    const setting = settingOf(flag)
    if (!appliesTo(setting, path, width)) return []
    return [`${setting.namePart}-${shot.settings[flag] ?? setting.fallback}`]
  })
  const parts = [
    path.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'home',
    shot.account && (shot.account === 'logged-out' ? 'logged-out' : `as-${shot.account}`),
    ...settings,
    shot.dark && 'dark',
    shot.double && '2x',
    ...steps.map((step) =>
      slug(
        [
          step.build && 'open',
          step.hover && 'hover',
          step.within,
          step.nth && `nth ${step.nth}`,
          step.text,
        ]
          .filter(Boolean)
          .join(' '),
      ),
    ),
  ]
  const name = parts.filter(Boolean).join('-')
  if (name.length <= MAX_NAME) return `${name}-${width}`
  const hash = createHash('sha256')
    // The account is added only when given, so the preview User's names keep their hashes.
    .update(
      JSON.stringify([
        path,
        settings,
        shot.dark,
        shot.double,
        steps,
        ...(shot.account ? [shot.account] : []),
      ]),
    )
    .digest('hex')
    .slice(0, 8)
  return `${name.slice(0, MAX_NAME - 9).replace(/-$/, '')}-${hash}-${width}`
}

/** Where a matched element sits: its kind, and the regions around it, innermost first. */
export interface Match {
  kind: string
  regions: string[]
}

/**
 * The error for a step that matches several elements: each match, and the `--within` that picks
 * it, the innermost region no other match is in, or else the `--nth` that does.
 */
export function ambiguousStep(url: string, step: Step, matches: Match[]): string {
  const option = stepOption(step)
  const lines = matches.map((match, index) => {
    const others = matches.filter((_, other) => other !== index).flatMap((other) => other.regions)
    const pick = match.regions.find((region) => !others.includes(region))
    const place = match.regions.length ? ` in ${match.regions.join(' in ')}` : ''
    const how = pick
      ? `pick it with --within ${quote(pick)} ${option} ${quote(step.text)}`
      : `pick it with ${step.within ? `--within ${quote(step.within)} ` : ''}--nth ${index + 1} ${option} ${quote(step.text)}`
    return `  ${index + 1}. ${match.kind}${place}: ${how}`
  })
  const scope = step.within ? ` within ${step.within}` : ''
  return [
    `${matches.length} elements on ${url} match ${option} "${step.text}"${scope}:`,
    ...lines,
  ].join('\n')
}

const quote = (text: string) => (/^[\w-]+$/.test(text) ? text : `"${text}"`)
