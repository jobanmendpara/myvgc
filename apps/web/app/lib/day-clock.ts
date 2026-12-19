import { type CalendarDate, today } from '@myvgc/core/schema'

// The day on the device, kept current while a page stays open (MYVGC-717): a form left open across
// a Regulation's start day moves to the new Regulation without waiting for the calendar to be
// asked for again. A timer fires just after the device's midnight; a phone that slept through it
// may run timers late, so the day is also checked whenever the page becomes visible or regains
// focus.

/** Milliseconds from `now` to the start of the next day on the device, at least one. */
export function untilNextDay(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return Math.max(1, next.getTime() - now.getTime())
}

export interface DayClockOptions {
  /** Called with the new day whenever the device's day changes. */
  onDay: (day: CalendarDate) => void
  win?: Pick<Window, 'addEventListener' | 'removeEventListener'>
  doc?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>
}

/** Watches for the device's day to change, as above. Returns a function that stops. */
export function watchDayChange({ onDay, win = window, doc = document }: DayClockOptions) {
  let day = today()
  let timer: ReturnType<typeof setTimeout> | undefined
  const check = () => {
    const now = new Date()
    const current = today(now)
    if (current !== day) {
      day = current
      onDay(current)
    }
    clearTimeout(timer)
    timer = setTimeout(check, untilNextDay(now))
  }
  const onVisibility = () => {
    if (doc.visibilityState === 'visible') check()
  }
  doc.addEventListener('visibilitychange', onVisibility)
  win.addEventListener('focus', check)
  timer = setTimeout(check, untilNextDay(new Date()))
  return () => {
    doc.removeEventListener('visibilitychange', onVisibility)
    win.removeEventListener('focus', check)
    clearTimeout(timer)
  }
}
