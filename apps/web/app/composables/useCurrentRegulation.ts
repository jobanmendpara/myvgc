import { type Regulation, currentRegulation } from '@myvgc/core/schema'
import type { ComputedRef } from 'vue'

/**
 * The Regulation a new Team starts in: the current one, worked out on the device from the
 * calendar it last had and its own today, so a Team built with no signal across a Regulation's
 * start day still gets the new one (ADR 17). It follows the device's day, so a page left open
 * across a Regulation's start day moves on at midnight (MYVGC-717). An empty string until the
 * device has ever had the calendar, which the API then fills in.
 */
export function useCurrentRegulation(): ComputedRef<Regulation> {
  const calendar = useInstallCalendar()
  const day = useToday()
  return computed(() =>
    calendar.value.regulations.length ? currentRegulation(calendar.value, day.value) : '',
  )
}

/**
 * Keeps a new Team's Regulation on the current one while the User hasn't picked another, so a
 * fresher calendar reaching an open form moves it along.
 */
export function followCurrentRegulation(
  fields: { regulation: Regulation },
  current: ComputedRef<Regulation>,
  onFollow?: (regulation: Regulation) => void,
) {
  watch(current, (now, before) => {
    if (fields.regulation !== before) return
    fields.regulation = now
    onFollow?.(now)
  })
}
