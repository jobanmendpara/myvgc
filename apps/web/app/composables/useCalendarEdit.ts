import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { calendarEditFailureMessage, fieldErrorsOf } from '@/lib/api'

/**
 * An Admin's change to the calendar (ADR 38): sent straight to the API, online only, never through
 * the outbox. Once it is saved, the calendar is fetched again, so every picker and default in the
 * app follows it. `fields` holds the API's message for each of the form's fields; `message`
 * anything else, such as the counts that keep a Regulation in use from being deleted.
 */
export function useCalendarEdit(
  what: string,
  formFields: readonly string[],
  send: () => Promise<unknown>,
  onDone: () => void,
) {
  const queryClient = useQueryClient()
  const edit = useMutation({
    mutationFn: send,
    networkMode: 'always',
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: calendarQuery.queryKey })
      onDone()
    },
  })
  const allFields = computed(() => fieldErrorsOf(edit.error.value) ?? {})
  const fields = computed(() =>
    Object.fromEntries(Object.entries(allFields.value).filter(([key]) => formFields.includes(key))),
  )
  const message = computed(() => {
    const error = edit.error.value
    if (!error) return undefined
    const named = Object.keys(allFields.value)
    if (named.length === 0) return calendarEditFailureMessage(error, what)
    const elsewhere = Object.entries(allFields.value).filter(([key]) => !formFields.includes(key))
    return elsewhere.length > 0 ? elsewhere.map(([, text]) => text).join(' ') : undefined
  })
  return { edit, fields, message }
}
