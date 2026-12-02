import { BUNDLED_CALENDAR, type Regulation, currentRegulation, today } from '@myvgc/core/schema'
import type { ComputedRef } from 'vue'

/**
 * The Regulation a new Team starts in: the current one, as `/api/calendar` last said. The answer
 * is kept on the phone, so a Team built with no signal starts in it too (ADR 17). Until the phone
 * has ever had an answer, the bundled calendar says.
 */
export function useCurrentRegulation(): ComputedRef<Regulation> {
  const calendar = useCalendar()
  return computed(
    () => calendar.data.value?.currentRegulation ?? currentRegulation(BUNDLED_CALENDAR, today()),
  )
}

/**
 * Keeps a new Team's Regulation on the current one while the User hasn't picked another, so a
 * fresher answer from `/api/calendar` reaching an open form moves it along.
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
