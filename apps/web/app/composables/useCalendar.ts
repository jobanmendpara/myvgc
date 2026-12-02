import type { CalendarView } from '@myvgc/core/schema'
import { useQuery } from '@tanstack/vue-query'

/** The install's Seasons and Regulation dates, with the server's idea of today (ADR 39). */
export function useCalendar() {
  return useQuery({
    queryKey: ['calendar'],
    queryFn: () => $fetch<CalendarView>('/api/calendar'),
    staleTime: 60 * 60 * 1000,
  })
}
