// Added by the iOS shell to every page of the web app. It tells the native tab bar what the page
// is showing, and lets the bar use the web app's own links and menu. It relies only on the header:
// the `Main` links and the `Menu` button (apps/web/app/layouts/default.vue).
;(() => {
  const handler = window.webkit?.messageHandlers?.shell
  if (!handler || window.myvgcShell) return

  const LINKS = 'header nav[aria-label="Main"] a'
  const MENU = 'header button[aria-label="Menu"]'
  // Sheets, drawers and dialogs cover the bottom of the screen, where the tab bar is.
  const OVERLAY = '[role="dialog"], [role="alertdialog"]'
  // From this width the web app shows its own tabs.
  const wide = matchMedia('(min-width: 768px)')

  const covered = () =>
    [...document.querySelectorAll(OVERLAY)].some(
      (element) => !element.closest('[data-reka-popper-content-wrapper]'),
    )

  // The accent may be written in any CSS colour format, so draw it and read the pixel back.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  function accent() {
    const value = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()
    if (!value || !context) return null
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = value
    context.fillRect(0, 0, 1, 1)
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
  }

  // The shell makes the bar part of the bottom safe area, but `env(safe-area-inset-bottom)` stays 0
  // unless the page asks to cover the screen. With it, what the web app pins to the bottom (the
  // update banner, the sync bar) sits above the bar. The web app may rewrite the tag.
  function cover() {
    const viewport = document.querySelector('meta[name="viewport"]')
    if (viewport && !viewport.content.includes('viewport-fit')) {
      viewport.content += ', viewport-fit=cover'
    }
  }

  let sent = ''
  function report() {
    cover()
    const state = {
      path: location.pathname,
      tabs: !!document.querySelector(LINKS) && !wide.matches && !covered(),
      accent: accent(),
      dark: document.documentElement.dataset.mode === 'dark',
    }
    const next = JSON.stringify(state)
    if (next === sent) return
    sent = next
    handler.postMessage(state)
  }

  let queued = false
  function soon() {
    if (queued) return
    queued = true
    setTimeout(() => {
      queued = false
      report()
    }, 50)
  }

  // The tab bar's More takes the menu button's place.
  const style = document.createElement('style')
  // The space at the end of `main` lets a page's last line scroll clear of the bar.
  style.textContent = `@media (max-width: 767px) { ${MENU} { display: none !important; } }
    main::after { content: ''; display: block; height: env(safe-area-inset-bottom); }`
  document.head.append(style)

  new MutationObserver(soon).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['content', 'data-mode', 'data-palette'],
  })
  for (const name of ['pushState', 'replaceState']) {
    const original = history[name].bind(history)
    history[name] = (...args) => {
      original(...args)
      soon()
    }
  }
  addEventListener('popstate', soon)
  wide.addEventListener('change', soon)

  window.myvgcShell = {
    open(path) {
      if (location.pathname === path) return scrollTo({ top: 0, behavior: 'smooth' })
      document.querySelector(`${LINKS}[href="${path}"]`)?.click()
    },
    more() {
      document.querySelector(MENU)?.click()
    },
  }
  report()
})()
// TEMPORARY: a stand-in for the update banner, to screenshot in the simulator.
setTimeout(() => {
  const banner = document.createElement('div')
  banner.className =
    'message-box fixed inset-x-0 bottom-0 z-50 items-center rounded-none pb-[env(safe-area-inset-bottom)]'
  banner.innerHTML =
    '<span class="message-title min-w-0 flex-1 px-3 py-2">A new version of MyVGC is ready</span><button style="margin-right:12px;padding:8px 16px;background:red;color:white">Reload</button>'
  document.body.append(banner)
}, 8000)
