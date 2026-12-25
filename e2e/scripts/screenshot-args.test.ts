// Tests how `pnpm screenshots` reads its arguments and names its files (DEV-186, DEV-198, DEV-199, DEV-409,
// DEV-227, DEV-228), whom it signs in as (MYVGC-710), and what a refused run prints (DEV-241). Taking real shots needs a running
// preview; DEV-186's, DEV-198's and DEV-227's PRs show it run end to end. Run with
// `pnpm test:scripts`.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import {
  HELP,
  USAGE,
  ambiguousStep,
  parseShots,
  shotName,
  MAX_NAME,
  loginFor,
  shotStorage,
  signInRequest,
} from './screenshot-args.ts'

describe('parseShots', () => {
  test('with no path, takes the Team, with every option given', () => {
    expect(parseShots([])).toEqual([{ steps: [], settings: {} }])
    expect(parseShots(['--'])).toEqual([{ steps: [], settings: {} }])
    expect(parseShots(['--click', 'Sprite style', '--sprite-style', 'inline', '--dark'])).toEqual([
      { steps: [{ text: 'Sprite style' }], settings: { 'sprite-style': 'inline' }, dark: true },
    ])
  })

  test('gives each path the clicks before the first path, then the clicks that follow it', () => {
    expect(
      parseShots([
        '--',
        '--click',
        'Sprite style',
        '/opponents',
        '/teams',
        '--click',
        'Stacked tiles',
      ]),
    ).toEqual([
      { path: '/opponents', steps: [{ text: 'Sprite style' }], settings: {} },
      {
        path: '/teams',
        steps: [{ text: 'Sprite style' }, { text: 'Stacked tiles' }],
        settings: {},
      },
    ])
  })

  test('picks the region of the click that follows --within', () => {
    expect(
      parseShots(['/teams/abc/edit', '--within', 'main', '--click', 'Dragonite', '--click', 'x']),
    ).toEqual([
      {
        path: '/teams/abc/edit',
        steps: [{ text: 'Dragonite', within: 'main' }, { text: 'x' }],
        settings: {},
      },
    ])
  })

  test('--open-build opens a Pokémon build by its slot, with no species named', () => {
    expect(
      parseShots(['/teams/abc/edit', '--open-build', '1', '--click', 'Change Held item']),
    ).toEqual([
      {
        path: '/teams/abc/edit',
        steps: [{ text: 'Pokémon 1', build: 1 }, { text: 'Change Held item' }],
        settings: {},
      },
    ])
  })

  test('picks the match of the click that follows --nth, with --within in either order', () => {
    expect(
      parseShots([
        '/teams/new/build',
        '--nth',
        '1',
        '--click',
        'Add a Pokémon',
        '--within',
        'main',
        '--nth',
        '3',
        '--click',
        'Change',
        '--nth',
        '2',
        '--within',
        'dialog',
        '--click',
        'Held item',
      ]),
    ).toEqual([
      {
        path: '/teams/new/build',
        steps: [
          { text: 'Add a Pokémon', nth: 1 },
          { text: 'Change', within: 'main', nth: 3 },
          { text: 'Held item', within: 'dialog', nth: 2 },
        ],
        settings: {},
      },
    ])
  })

  test('takes hovers at desktop width, and clicks at one width, in order with the rest', () => {
    expect(
      parseShots([
        '--click',
        'Display options for Teams',
        '/teams/abc',
        '--nth',
        '1',
        '--hover',
        'Fake Out',
        '--within',
        'main',
        '--phone-click',
        'Fake Out details',
        '--desktop-click',
        'Close',
      ]),
    ).toEqual([
      {
        path: '/teams/abc',
        steps: [
          { text: 'Display options for Teams' },
          { text: 'Fake Out', nth: 1, hover: true, width: 'desktop' },
          { text: 'Fake Out details', within: 'main', width: 'phone' },
          { text: 'Close', width: 'desktop' },
        ],
        settings: {},
      },
    ])
  })

  test('gives a Sprite style before the first path to every path that shows Sprites', () => {
    expect(
      parseShots(['--sprite-style', 'stacked-tiles', '/teams/abc/edit', '/settings', '/opponents']),
    ).toEqual([
      { path: '/teams/abc/edit', steps: [], settings: { 'sprite-style': 'stacked-tiles' } },
      { path: '/settings', steps: [], settings: {} },
      { path: '/opponents', steps: [], settings: { 'sprite-style': 'stacked-tiles' } },
    ])
  })

  test('lets a path’s own Sprite style replace the one before the first path', () => {
    expect(
      parseShots([
        '--sprite-style',
        'leading-slot',
        '/teams',
        '/opponents',
        '--sprite-style',
        'inline',
      ]),
    ).toEqual([
      { path: '/teams', steps: [], settings: { 'sprite-style': 'leading-slot' } },
      { path: '/opponents', steps: [], settings: { 'sprite-style': 'inline' } },
    ])
  })

  test('takes a Sprite style after each path', () => {
    expect(
      parseShots([
        '/teams',
        '--sprite-style',
        'inline',
        '/teams',
        '--sprite-style',
        'stacked-tiles',
      ]),
    ).toEqual([
      { path: '/teams', steps: [], settings: { 'sprite-style': 'inline' } },
      { path: '/teams', steps: [], settings: { 'sprite-style': 'stacked-tiles' } },
    ])
  })

  test('gives an Editor layout before the first path to the Teams paths only', () => {
    expect(
      parseShots([
        '--editor-layout',
        'slot-rail',
        '--details-style',
        'inline',
        '/teams/a/edit',
        '/opponents',
      ]),
    ).toEqual([
      {
        path: '/teams/a/edit',
        steps: [],
        settings: { 'details-style': 'inline', 'editor-layout': 'slot-rail' },
      },
      { path: '/opponents', steps: [], settings: { 'details-style': 'inline' } },
    ])
  })

  test('gives the dark theme and 2× pixel ratio before the first path to every path', () => {
    expect(parseShots(['--dark', '/statistics', '--2x', '/teams'])).toEqual([
      { path: '/statistics', steps: [], settings: {}, dark: true, double: true },
      { path: '/teams', steps: [], settings: {}, dark: true },
    ])
    expect(parseShots(['/statistics', '/statistics', '--dark'])).toEqual([
      { path: '/statistics', steps: [], settings: {} },
      { path: '/statistics', steps: [], settings: {}, dark: true },
    ])
  })

  test('signs in as another User, or not at all, before the first path or after a path', () => {
    expect(parseShots(['--logged-out', '/login', '/signup'])).toEqual([
      { path: '/login', account: 'logged-out', steps: [], settings: {} },
      { path: '/signup', account: 'logged-out', steps: [], settings: {} },
    ])
    expect(parseShots(['/admin', '--as', 'superadmin', '/settings', '--as', 'plain'])).toEqual([
      { path: '/admin', account: 'superadmin', steps: [], settings: {} },
      { path: '/settings', account: 'plain', steps: [], settings: {} },
    ])
    // A path's own replaces the one before the first path; a path with none keeps it.
    expect(parseShots(['--as', 'superadmin', '/admin', '/login', '--logged-out'])).toEqual([
      { path: '/admin', account: 'superadmin', steps: [], settings: {} },
      { path: '/login', account: 'logged-out', steps: [], settings: {} },
    ])
    // The preview User by default, as before.
    expect(parseShots(['/admin'])).toEqual([{ path: '/admin', steps: [], settings: {} }])
  })

  test('asks for the usage with --help, whatever else is given', () => {
    expect(parseShots(['--help'])).toBe(HELP)
    expect(parseShots(['/teams', '--bogus', '-h'])).toBe(HELP)
  })

  test.each([
    [['/teams', '--dark', '--dark'], /--dark is given twice for path 1 \(\/teams\)/],
    [['--2x', '--2x'], /--2x is given twice for every path/],
    [['--sprite-style'], /--sprite-style needs one of inline, leading-slot, stacked-tiles/],
    [['--sprite-style', 'Stacked tiles'], /--sprite-style needs one of/],
    [['/settings', '--sprite-style', 'inline'], /path 1 \(\/settings\) has no Sprite style/],
    [['--sprite-style', 'inline', '/settings'], /None of the paths has a Sprite style/],
    [['--sprite-style', 'inline', '--sprite-style', 'inline'], /--sprite-style is given twice/],
    [
      ['/teams', '/settings', '/opponents', '--sprite-style', 'stacked-tiles'],
      /--sprite-style is given after path 3 \(\/opponents\) but not after path 1 \(\/teams\), which would show the default/,
    ],
    [
      // The same page given twice is told apart by position (DEV-241).
      ['/teams/a', '--sprite-style', 'stacked-tiles', '/teams/a', '--click', 'Grouped'],
      /given after path 1 \(\/teams\/a\) but not after path 2 \(\/teams\/a\),/,
    ],
    [['--type-icon-style', 'pills'], /--type-icon-style needs one of compact, badges, labelled/],
    [['/statistics', '--move-layout', 'two-columns'], /path 1 \(\/statistics\) has no Move layout/],
    [['--details-style', 'card'], /--details-style needs one of short-card, full-card, inline/],
    [['--editor-layout', 'rail'], /--editor-layout needs one of whole-form, slot-rail, slot-strip/],
    [['/opponents', '--editor-layout', 'slot-rail'], /path 1 \(\/opponents\) has no Editor layout/],
    [['--editor-layout', 'slot-rail', '/opponents'], /None of the paths has an Editor layout/],
    [['--click'], /--click needs/],
    [['/teams', '--click', '--click', 'x'], /--click needs/],
    [['--click', ' '], /--click needs/],
    [['--open-build'], /--open-build needs a slot from 1 to 6/],
    [['--open-build', '7'], /--open-build needs a slot from 1 to 6/],
    [['--open-build', 'Dragonite'], /--open-build needs a slot from 1 to 6/],
    [
      ['--within', 'main', '--open-build', '1'],
      /--within main needs a --click or --hover right after/,
    ],
    [['--within'], /--within needs the region/],
    [['--within', 'main'], /--within main needs a --click or --hover right after it/],
    [['--within', 'main', '--dark', '--click', 'x'], /needs a --click or --hover right after it/],
    [['--nth'], /--nth needs a whole number from 1/],
    [['--nth', '0', '--click', 'x'], /--nth needs a whole number from 1/],
    [['--nth', 'two', '--click', 'x'], /--nth needs a whole number from 1/],
    [['--nth', '2'], /--nth 2 needs a --click or --hover right after it/],
    [
      ['--nth', '2', '--within', 'main', '--dark'],
      /--within main needs a --click or --hover right after it/,
    ],
    [['--nth', '2', '--nth', '3', '--click', 'x'], /--nth is given twice for one step/],
    [['--within', 'a', '--within', 'b', '--click', 'x'], /--within is given twice/],
    [['--hover'], /--hover needs the text of the element/],
    [['--phone-click', '--dark'], /--phone-click needs the text of the element/],
    [['--nth', '2', '--desktop-click'], /--desktop-click needs the text/],
    [['--phone-hover', 'x'], /There is no --phone-hover: a phone has no hover/],
    [['--desktop-hover', 'x'], /There is no --desktop-hover/],
    [['--as'], /--as needs one of superadmin, plain, such as --as superadmin/],
    [['/admin', '--as', 'admin'], /--as needs one of superadmin, plain/],
    [['/admin', '--as', '--dark'], /--as needs one of superadmin, plain/],
    [['/login', '--logged-out', '--logged-out'], /--logged-out is given twice for path 1/],
    [['--as', 'plain', '--as', 'plain', '/a'], /--as plain is given twice for every path/],
    [
      ['/admin', '--as', 'plain', '--as', 'superadmin'],
      /--as plain and --as superadmin are both given for path 1 \(\/admin\); give one/,
    ],
    [['--logged-out', '--as', 'plain', '/a'], /--logged-out and --as plain are both given/],
    // With no path the shot is the preview User's Team.
    [['--logged-out'], /--logged-out needs a path, such as \/login/],
    [['--as', 'superadmin', '--dark'], /--as superadmin needs a path, such as \/admin/],
    [['teams'], /start with \//],
    [['--full'], /Unknown option --full/],
  ])('refuses %j', (args, message) => {
    expect(() => parseShots(args)).toThrow(message)
  })
})

describe('a refused run', () => {
  // Refused before it looks for a preview, so it runs with none.
  const run = (args: string[]) =>
    spawnSync(
      process.execPath,
      [fileURLToPath(new URL('screenshots.ts', import.meta.url)), ...args],
      {
        encoding: 'utf8',
      },
    )

  test('exits 64 and ends with the reason, not the usage (DEV-241)', () => {
    const paths = Array.from({ length: 12 }, (_, i) => `/teams/${i < 6 ? 'a' : 'b'}`)
    const args = paths.flatMap((path, i) =>
      i < 11 ? [path, '--sprite-style', 'stacked-tiles'] : [path],
    )
    const { status, stdout, stderr } = run(args)
    expect(status).toBe(64)
    expect(stdout).toBe('')
    const lines = stderr.trimEnd().split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatch(/refused these arguments \(--help lists the options\)/)
    expect(lines[1]).toMatch(/but not after path 12 \(\/teams\/b\), which would show the default/)
    expect(stderr).not.toContain('Usage:')
  })
})

describe('USAGE', () => {
  test('says which paths an option applies to, and lists each page setting', () => {
    expect(USAGE).toMatch(/Options before the first path apply to every path/)
    expect(USAGE).toMatch(
      /--sprite-style <value> +the Sprite style: inline, leading-slot, stacked-tiles \(default inline\)/,
    )
    expect(USAGE).toMatch(
      /--type-icon-style <value> +the Type icon style: compact, badges, labelled/,
    )
    expect(USAGE).toMatch(/--move-layout <value> +the Move layout: one-column, two-columns/)
    expect(USAGE).toMatch(
      /--details-style <value> +the Details style: short-card, full-card, inline/,
    )
    expect(USAGE).toMatch(
      /--editor-layout <value> +the Editor layout: whole-form, slot-rail, slot-strip \(default whole-form\)\n +shows at desktop width only; the phone shot is saved without it/,
    )
    expect(USAGE).toMatch(/--within <region>/)
    expect(USAGE).toMatch(/--nth <n>/)
    expect(USAGE).toMatch(/--hover <text> +hover the element .* at desktop/)
    expect(USAGE).toMatch(/--phone-click <text> .* --desktop-click <text>/)
    expect(USAGE).toMatch(/--logged-out +take the shot without signing in/)
    expect(USAGE).toMatch(/--as <superadmin\|plain> sign in as the Superadmin \(by username\)/)
  })
})

describe('loginFor', () => {
  // As `pnpm preview` seeds them (DEV-446).
  const preview = {
    email: 'preview@example.com',
    password: 'preview-password',
    logins: [
      { label: 'the seeded User, an Admin', login: 'preview@example.com', password: 'p1' },
      { label: 'the Superadmin', login: 'superadmin', password: 'p2' },
      { label: 'a plain User', login: 'plain@example.com', password: 'p3' },
    ],
  }

  test('signs in as the preview User by default, and as no one logged out', () => {
    expect(loginFor(undefined, preview)).toEqual({
      login: 'preview@example.com',
      password: 'preview-password',
    })
    expect(loginFor('logged-out', preview)).toBeUndefined()
  })

  test('signs in as the Superadmin by username, and as the plain User by email', () => {
    expect(loginFor('superadmin', preview)).toEqual({ login: 'superadmin', password: 'p2' })
    expect(loginFor('plain', preview)).toEqual({ login: 'plain@example.com', password: 'p3' })
  })

  test('says to restart a preview from before it seeded the other logins', () => {
    const old = { email: 'preview@example.com', password: 'preview-password' }
    expect(loginFor(undefined, old)).toEqual({
      login: 'preview@example.com',
      password: 'preview-password',
    })
    expect(() => loginFor('superadmin', old)).toThrow(
      /no Superadmin login, so --as superadmin can't sign in.*pnpm preview:stop/,
    )
    expect(() => loginFor('plain', { ...old, logins: [preview.logins[0]!] })).toThrow(
      /no plain User login/,
    )
  })
})

describe('signInRequest', () => {
  test('signs in by email when the login has an @, and by username otherwise, as the form does', () => {
    expect(signInRequest({ login: 'plain@example.com', password: 'p' })).toEqual({
      path: '/api/auth/sign-in/email',
      data: { email: 'plain@example.com', password: 'p' },
    })
    expect(signInRequest({ login: 'superadmin', password: 'p' })).toEqual({
      path: '/api/auth/sign-in/username',
      data: { username: 'superadmin', password: 'p' },
    })
  })
})

describe('shotStorage', () => {
  test('stores the Sprite style for the page the path belongs to', () => {
    expect(
      shotStorage(
        { steps: [], settings: { 'sprite-style': 'stacked-tiles' } },
        '/opponents/x',
        'phone',
      ),
    ).toEqual({ 'myvgc-sprite-styles': '{"opponents":"stacked-tiles"}' })
    expect(shotStorage({ steps: [], settings: {} }, '/opponents/x', 'phone')).toEqual({})
  })

  test('stores the Type icon style and Move layout for the page the path belongs to', () => {
    expect(
      shotStorage(
        { steps: [], settings: { 'type-icon-style': 'labelled', 'move-layout': 'two-columns' } },
        '/tournaments/x',
        'desktop',
      ),
    ).toEqual({
      'myvgc-type-icon-styles': '{"tournaments":"labelled"}',
      'myvgc-move-layouts': '{"tournaments":"two-columns"}',
    })
  })

  test('stores the Types layout on the Types page only', () => {
    expect(
      shotStorage(
        { steps: [], settings: { 'types-layout': 'calculator' } },
        '/pokedex/types',
        'phone',
      ),
    ).toEqual({ 'myvgc-types-layout': 'calculator' })
    expect(
      shotStorage(
        { steps: [], settings: { 'types-layout': 'list' } },
        '/pokedex/types/fire',
        'phone',
      ),
    ).toEqual({})
  })

  test('stores the Details style for the page the path belongs to', () => {
    expect(
      shotStorage({ steps: [], settings: { 'details-style': 'inline' } }, '/opponents/x', 'phone'),
    ).toEqual({ 'myvgc-details-styles': '{"opponents":"inline"}' })
  })

  test('stores the Editor layout on Teams at desktop width only, where it shows', () => {
    const shot = { steps: [], settings: { 'editor-layout': 'slot-rail' } }
    expect(shotStorage(shot, '/teams/abc/edit', 'desktop')).toEqual({
      'myvgc-editor-layout': 'slot-rail',
    })
    expect(shotStorage(shot, '/teams/abc/edit', 'phone')).toEqual({})
    expect(shotStorage(shot, '/opponents/x', 'desktop')).toEqual({})
  })

  test('stores the dark theme as the theme Device setting does', () => {
    expect(shotStorage({ steps: [], settings: {}, dark: true }, '/settings', 'phone')).toEqual({
      'myvgc-mode': 'dark',
    })
  })
})

describe('shotName', () => {
  test('names an opened Pokémon build by its slot', () => {
    expect(
      shotName({ steps: [{ text: 'Pokémon 2', build: 2 }], settings: {} }, '/settings', 'phone'),
    ).toBe('settings-open-pokemon-2-phone')
  })

  test('names the page, its page settings (the defaults too), then each click, then the width', () => {
    expect(
      shotName(
        { steps: [], settings: { 'type-icon-style': 'badges', 'move-layout': 'two-columns' } },
        '/opponents',
        'phone',
      ),
    ).toBe('opponents-sprite-inline-types-badges-moves-two-columns-details-short-card-phone')
    expect(shotName({ steps: [], settings: {} }, '/teams/aBc1', 'phone')).toBe(
      'teams-aBc1-sprite-inline-types-compact-moves-one-column-details-short-card-phone',
    )
    expect(
      shotName(
        {
          steps: [{ text: 'Sprite style' }, { text: 'Stacked tiles' }],
          settings: { 'sprite-style': 'leading-slot' },
        },
        '/teams/aBc1',
        'desktop',
      ),
    ).toBe(
      'teams-aBc1-sprite-leading-slot-types-compact-moves-one-column-details-short-card-editor-whole-form-sprite-style-stacked-tiles-desktop',
    )
    expect(shotName({ steps: [], settings: {} }, '/', 'phone')).toBe('home-phone')
    expect(shotName({ steps: [], settings: {} }, '/settings', 'phone')).toBe('settings-phone')
    expect(shotName({ steps: [], settings: {}, account: 'logged-out' }, '/login', 'phone')).toBe(
      'login-logged-out-phone',
    )
    expect(
      shotName({ steps: [], settings: {}, account: 'superadmin', dark: true }, '/admin', 'phone'),
    ).toBe('admin-as-superadmin-dark-phone')
    expect(shotName({ steps: [], settings: {}, account: 'plain' }, '/settings', 'desktop')).toBe(
      'settings-as-plain-desktop',
    )
    expect(
      shotName(
        { steps: [{ text: 'Games' }], settings: {}, dark: true, double: true },
        '/statistics',
        'phone',
      ),
    ).toBe('statistics-sprite-inline-dark-2x-games-phone')
  })

  test('names the Editor layout on Teams at desktop width only, where it shows', () => {
    const shot = { steps: [], settings: { 'editor-layout': 'slot-rail' } }
    expect(shotName(shot, '/teams/aBc1/edit', 'desktop')).toBe(
      'teams-aBc1-edit-sprite-inline-types-compact-moves-one-column-details-short-card-editor-slot-rail-desktop',
    )
    expect(shotName(shot, '/teams/aBc1/edit', 'phone')).toBe(
      'teams-aBc1-edit-sprite-inline-types-compact-moves-one-column-details-short-card-phone',
    )
  })

  test('keeps a seeded Team’s edit page whole, every page setting named', () => {
    const name = shotName(
      { steps: [], settings: { 'details-style': 'full-card', 'editor-layout': 'slot-strip' } },
      '/teams/ecd6a993-cee1-41e1-86a7-f02d1fdd2390/edit',
      'desktop',
    )
    expect(name).toMatch(/-details-full-card-editor-slot-strip-desktop$/)
    expect(name).not.toMatch(/[0-9a-f]{8}-desktop$/)
  })

  test('names a click’s region before its text', () => {
    expect(
      shotName(
        { steps: [{ text: 'Dragonite', within: 'Pokémon' }], settings: {} },
        '/settings',
        'phone',
      ),
    ).toBe('settings-pokemon-dragonite-phone')
    expect(
      shotName(
        { steps: [{ text: 'Change', within: 'main', nth: 3 }], settings: {} },
        '/settings',
        'phone',
      ),
    ).toBe('settings-main-nth-3-change-phone')
  })

  test('names only the steps taken at that width, and a hover as one', () => {
    const shot = {
      steps: [
        { text: 'Fake Out', nth: 1, hover: true as const, width: 'desktop' as const },
        { text: 'Fake Out details', width: 'phone' as const },
        { text: 'Games' },
      ],
      settings: {},
    }
    expect(shotName(shot, '/settings', 'desktop')).toBe(
      'settings-hover-nth-1-fake-out-games-desktop',
    )
    expect(shotName(shot, '/settings', 'phone')).toBe('settings-fake-out-details-games-phone')
  })

  test('cuts a long name and adds a hash of the whole shot, so long shots never share a file', () => {
    const round =
      '/tournaments/ecd6a993-cee1-41e1-86a7-f02d1fdd2390/rounds/943e533e-7eed-4e80-9acd-51678ef3231f'
    const one = shotName(
      { steps: [{ text: 'Games' }, { text: 'Game 1' }], settings: {} },
      round,
      'phone',
    )
    const two = shotName(
      { steps: [{ text: 'Games' }, { text: 'Game 2' }], settings: {} },
      round,
      'phone',
    )
    expect(one).not.toBe(two)
    expect(one).toMatch(/^tournaments-ecd6a993-.*-[0-9a-f]{8}-phone$/)
    expect(one.length).toBeLessThanOrEqual(MAX_NAME + '-phone'.length)
    // The preview User's shot keeps the hash it had before --as (MYVGC-710); another User's
    // differs.
    expect(one).toMatch(/-ff7e2294-phone$/)
    const asPlain = shotName(
      { steps: [{ text: 'Games' }, { text: 'Game 1' }], settings: {}, account: 'plain' },
      round,
      'phone',
    )
    expect(asPlain).not.toBe(one)
    expect(asPlain).toMatch(/^tournaments-ecd6a993-.*-[0-9a-f]{8}-phone$/)
  })
})

describe('ambiguousStep', () => {
  test('names each match and the --within that picks it', () => {
    const message = ambiguousStep('http://x/teams/abc/edit', { text: 'Dragonite' }, [
      { kind: 'a link', regions: ['Pokémon in Sun', 'complementary', 'main'] },
      { kind: 'a button', regions: ['Pokémon', 'main'] },
    ])
    expect(message).toBe(
      [
        '2 elements on http://x/teams/abc/edit match --click "Dragonite":',
        '  1. a link in Pokémon in Sun in complementary in main: pick it with --within "Pokémon in Sun" --click Dragonite',
        '  2. a button in Pokémon in main: pick it with --within "Pokémon" --click Dragonite',
      ].join('\n'),
    )
  })

  test('names the --nth that picks a match no region tells apart', () => {
    expect(
      ambiguousStep('u', { text: 'Save', within: 'main' }, [
        { kind: 'a button', regions: ['main'] },
        { kind: 'a button', regions: ['main'] },
      ]),
    ).toBe(
      [
        '2 elements on u match --click "Save" within main:',
        '  1. a button in main: pick it with --within main --nth 1 --click Save',
        '  2. a button in main: pick it with --within main --nth 2 --click Save',
      ].join('\n'),
    )
    expect(
      ambiguousStep('u', { text: 'Add a Pokémon' }, [
        { kind: 'a button', regions: [] },
        { kind: 'a button', regions: [] },
      ]),
    ).toMatch(/2\. a button: pick it with --nth 2 --click "Add a Pokémon"$/)
  })

  test('names the step’s own option, such as --hover or --phone-click', () => {
    const matches = [
      { kind: 'text in a <span>', regions: [] },
      { kind: 'text in a <span>', regions: [] },
    ]
    expect(ambiguousStep('u', { text: 'Fake Out', hover: true, width: 'desktop' }, matches)).toBe(
      [
        '2 elements on u match --hover "Fake Out":',
        '  1. text in a <span>: pick it with --nth 1 --hover "Fake Out"',
        '  2. text in a <span>: pick it with --nth 2 --hover "Fake Out"',
      ].join('\n'),
    )
    expect(ambiguousStep('u', { text: 'Close', width: 'phone' }, matches)).toMatch(
      /^2 elements on u match --phone-click "Close":/,
    )
  })
})
