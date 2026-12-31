import { homePath } from '@/lib/paths'
import { useMutation } from '@tanstack/vue-query'

/**
 * Runs a Better Auth call from a form, turning its `{ error }` result into a thrown Error
 * so the page can show the message, then goes to `next` on success, or else to `home`, which
 * is worked out from the call's answer (`/` when not given).
 */
export function useAuthForm<T>(
  action: () => Promise<{ data?: T; error: { message?: string } | null }>,
  home: (data: T | undefined) => string = () => homePath,
) {
  const route = useRoute()
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await action()
      if (error) throw new Error(error.message || 'Something went wrong. Try again.')
      return data
    },
    onSuccess: (data) => {
      const next =
        typeof route.query.next === 'string' && route.query.next.startsWith('/')
          ? route.query.next
          : home(data)
      return navigateTo(next)
    },
  })
}
