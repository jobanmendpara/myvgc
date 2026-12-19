import { type CalendarDate, today } from '@myvgc/core/schema'
import type { Ref } from 'vue'
import { watchDayChange } from '@/lib/day-clock'

/**
 * Today on the device, as a calendar day that moves on at midnight while the page stays open, so
 * what is worked out from it, such as the current Regulation, moves on too (MYVGC-717).
 */
export function useToday(): Readonly<Ref<CalendarDate>> {
  const day = ref(today())
  onScopeDispose(watchDayChange({ onDay: (now) => (day.value = now) }))
  return readonly(day)
}
