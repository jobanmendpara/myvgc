import type { FetchStatus } from '@tanstack/vue-query'

/**
 * Which first-load state a page shows for a TanStack query (DESIGN.md, "Loading states"):
 * `loading` while its data is pending for the first time, for a skeleton, and `waitingOffline`
 * when that load is paused because the device has no signal and nothing is saved, so the page
 * says so rather than showing a skeleton that never ends. A refetch with data on screen is
 * neither.
 */
export function useFirstLoad(query: {
  isPending: Readonly<Ref<boolean>>
  fetchStatus: Readonly<Ref<FetchStatus>>
}) {
  const waitingOffline = computed(
    () => query.isPending.value && query.fetchStatus.value === 'paused',
  )
  const loading = computed(() => query.isPending.value && !waitingOffline.value)
  return { loading, waitingOffline }
}
