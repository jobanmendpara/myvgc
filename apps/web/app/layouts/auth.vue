<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'

const { palette } = useTheme()
// On a phone (below `md`) the theme switch is upright and flat, as in the drawer (MYVGC-958).
const wider = useMediaQuery('(min-width: 768px)')
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header
      class="site-header sticky top-0 z-30 md:static"
      :data-palette="palette"
      data-mode="dark"
    >
      <div
        class="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3"
      >
        <div class="flex items-center gap-2">
          <p class="wordmark flex items-center gap-1.5">
            <img src="/favicon.svg" alt="" width="24" height="24" class="rounded-[22%]" />
            MyVGC
          </p>
          <EnvironmentBadge />
        </div>
        <ThemePicker :shape="wider ? undefined : 'unslanted-flat'" />
      </div>
    </header>
    <main class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-4">
      <slot />
    </main>
  </div>
</template>
