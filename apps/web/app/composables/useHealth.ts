import { healthSchema } from '@myvgc/core/schema'
import { useQuery } from '@tanstack/vue-query'
import { HEALTH_KEY } from '@/lib/release-version'

/**
 * The public `GET /api/health` of the server this app is talking to: its Release version (the bare
 * number such as `0.3.8`, or null for an unreleased build) and its Environment's name (null on an
 * install without one). `data.value` is undefined until the first answer (or with no signal). Asked
 * for once: the app and the API it talks to come from the same image. Never saved on the device.
 */
export function useHealth() {
  return useQuery({
    queryKey: [HEALTH_KEY],
    queryFn: async () => healthSchema.parse(await $fetch('/api/health')),
    staleTime: Infinity,
    retry: false,
  })
}
