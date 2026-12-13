import { healthSchema } from '@myvgc/core/schema'
import { useQuery } from '@tanstack/vue-query'
import { RELEASE_VERSION_KEY } from '@/lib/release-version'

/**
 * The Release version of the server this app is talking to, from the public `GET /api/health`:
 * `data.value` is the bare number such as `0.3.8`, null for an unreleased build, and undefined
 * until the first answer (or with no signal). Asked for once: the app and the API it talks to
 * come from the same image. Never saved on the device.
 */
export function useReleaseVersion() {
  return useQuery({
    queryKey: [RELEASE_VERSION_KEY],
    queryFn: async () => healthSchema.parse(await $fetch('/api/health')).version,
    staleTime: Infinity,
    retry: false,
  })
}
