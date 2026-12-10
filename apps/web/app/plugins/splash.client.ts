import { planSplashDismissal, splashMaxHoldLeftMs } from '@/lib/splash-timing'

// Removes the Splash screen (modules/splash) once the first page is ready, or the error page, such
// as "Can't reach the server", has taken over, and at least one full wave has been shown. A page
// change inside the app never shows it again: it is in the static HTML only. If the app fails to
// start, or the first page is never ready, it leaves anyway after the maximum hold.
export default defineNuxtPlugin((nuxtApp) => {
  let leaving = false
  // The static HTML marks when it was first shown; without the mark (and so without the Splash
  // screen, which comes in the same markup), count it as shown for good.
  const shownFor = () =>
    performance.now() - (performance.getEntriesByName('splash-shown')[0]?.startTime ?? -Infinity)

  function leave() {
    if (leaving) return
    leaving = true
    clearTimeout(maxHold)
    const splash = document.querySelector<HTMLElement>('[data-splash]')
    if (!splash) return
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const { waitMs, fadeMs } = planSplashDismissal(shownFor(), reducedMotion)
    setTimeout(() => {
      if (fadeMs === 0) return splash.remove()
      splash.classList.add('splash-leaving')
      setTimeout(() => splash.remove(), fadeMs)
    }, waitMs)
  }

  const maxHold = setTimeout(leave, splashMaxHoldLeftMs(shownFor()))
  nuxtApp.hooks.hook('app:suspense:resolve', leave)
  nuxtApp.hooks.hook('app:error', leave)
})
