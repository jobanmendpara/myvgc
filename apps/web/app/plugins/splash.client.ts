import { planSplashDismissal } from '@/lib/splash-timing'

// Removes the Splash screen (modules/splash) once the first page is ready, or the error page, such
// as "Can't reach the server", has taken over, and at least one full wave has been shown. A page
// change inside the app never shows it again: it is in the static HTML only.
export default defineNuxtPlugin((nuxtApp) => {
  let leaving = false

  function leave() {
    if (leaving) return
    leaving = true
    const splash = document.querySelector<HTMLElement>('[data-splash]')
    if (!splash) return
    // The static HTML marks when it was first shown; without the mark, count a full wave as shown.
    const shownAt = performance.getEntriesByName('splash-shown')[0]?.startTime ?? -Infinity
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const { waitMs, fadeMs } = planSplashDismissal(performance.now() - shownAt, reducedMotion)
    setTimeout(() => {
      if (fadeMs === 0) return splash.remove()
      splash.classList.add('splash-leaving')
      setTimeout(() => splash.remove(), fadeMs)
    }, waitMs)
  }

  nuxtApp.hooks.hook('app:suspense:resolve', leave)
})
