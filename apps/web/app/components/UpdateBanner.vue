<script setup lang="ts">
import { RefreshCwIcon } from '@lucide/vue'
import { browserReloadEnvironment, reloadToNewVersion } from '@/lib/reload-to-new-version'

// A new version never loads on its own (ADR 17): it waits until the User chooses to reload, so a
// half-filled form isn't lost.
const { $pwa } = useNuxtApp()
const reloading = ref(false)

async function reload() {
  reloading.value = true
  // Activates the waiting version and reloads the page once it takes over, whether or not the
  // service worker controls this page (DEV-208).
  await reloadToNewVersion(
    browserReloadEnvironment(async () => {
      await $pwa?.updateServiceWorker(true)
    }),
  )
}
</script>

<template>
  <div
    v-if="$pwa?.needRefresh"
    role="status"
    class="message-box fixed right-0 bottom-0 left-(--app-sidebar-width,0px) z-50 items-center rounded-none pb-[env(safe-area-inset-bottom)]"
  >
    <span class="message-cell self-stretch">
      <RefreshCwIcon class="size-5" aria-hidden="true" />
    </span>
    <span class="message-title min-w-0 flex-1 px-3 py-2">A new version of MyVGC is ready</span>
    <Button size="sm" class="mr-3 mb-0" :disabled="reloading" @click="reload">Reload</Button>
  </div>
</template>
