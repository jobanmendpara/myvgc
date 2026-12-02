import type { Calendar, CalendarView } from '@myvgc/core/schema'
import { useQuery } from '@tanstack/vue-query'
import type { ComputedRef } from 'vue'

/**
 * The install's Seasons and Regulation dates from `/api/calendar`, the web app's only source of
 * them (ADR 39). Asked for again whenever a page uses it, the window regains focus or the signal
 * returns, so an Admin's edit reaches the device without a release; the copy kept on the device
 * (ADR 17) covers the time with no signal.
 */
export const calendarQuery = {
  queryKey: ['calendar'],
  queryFn: () => $fetch<CalendarView>('/api/calendar'),
  staleTime: 0,
} as const

export function useCalendar() {
  return useQuery(calendarQuery)
}

const NO_CALENDAR: Calendar = { regulations: [], seasons: [] }

/**
 * The install's calendar as this device last had it. Empty until the device has ever had an
 * answer: pickers then offer no Regulation, and a new Team or Tournament is sent without one, for
 * the API to fill in the current Regulation.
 */
export function useInstallCalendar(): ComputedRef<Calendar> {
  const calendar = useCalendar()
  return computed(() => calendar.data.value ?? NO_CALENDAR)
}
