<script setup lang="ts">
import { dashboardPath } from '@/lib/paths'
import { CloudOffIcon } from '@lucide/vue'
import { useElementSize } from '@vueuse/core'
import { AREAS, isInArea } from '@/lib/areas'

const route = useRoute()
const { palette } = useTheme()

// From `xl` a sidebar replaces the header (MYVGC-967). Its width is published for what is fixed
// to the bottom of the screen, such as the sync bar, to start beside it.
const { shown: sidebar, collapsed } = useSidebarLayout()
watchEffect(() => {
  const width = sidebar.value ? (collapsed.value ? '4rem' : '15rem') : '0px'
  document.documentElement.style.setProperty('--app-sidebar-width', width)
})
onUnmounted(() => document.documentElement.style.removeProperty('--app-sidebar-width'))

// An area in the list and detail layout fills the height below the header, so its list and
// pane scroll on their own (see ListDetail).
const wide = useWideLayout()
const split = computed(() => !!route.meta.listDetail && wide.value)

// Changes waiting on this device show in a bar at the bottom of the screen (DEV-167). The Round
// form has its own banner for a refused change, and its buttons sit at the bottom.
const { bar, online } = useSyncBar()
const onRoundForm = computed(() => /^\/tournaments\/[^/]+\/rounds\//.test(route.path))
const shownBar = computed(() => (onRoundForm.value ? undefined : bar.value))
// The offline notice sits above the bar (DEV-246).
const syncBarShown = useSyncBarShown()
watchEffect(() => (syncBarShown.value = !!shownBar.value))
onUnmounted(() => (syncBarShown.value = false))

// How far down anything else that sticks to the top of a phone's screen has to sit.
const header = useTemplateRef('header')
const { height: headerHeight } = useElementSize(header, undefined, { box: 'border-box' })
watchEffect(() => {
  document.documentElement.style.setProperty('--app-header-height', `${headerHeight.value}px`)
})
onUnmounted(() => document.documentElement.style.removeProperty('--app-header-height'))

// Fetches the Pokédex's details in the background, so they are on the device before the User is
// somewhere with no signal (ADR 17).
useChampionsPokedex()
</script>

<template>
  <div class="flex" :class="[split ? 'h-dvh' : 'min-h-dvh', sidebar ? 'flex-row' : 'flex-col']">
    <AppSidebar v-if="sidebar" :online="online" />
    <!-- Stays at the top on a phone. Without a solid bar there, iOS blurs the top of the Home
         Screen app over the icon and title (MYVGC-933). -->
    <header
      v-else
      ref="header"
      class="site-header sticky top-0 z-30 shrink-0 md:static"
      :data-palette="palette"
      data-mode="dark"
    >
      <div
        class="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-2 gap-y-2 px-4 py-3"
      >
        <div class="flex items-center gap-2">
          <MainMenuDrawer />
          <NuxtLink :to="dashboardPath" class="wordmark flex items-center gap-1.5">
            <!-- The app icon. Decorative, so the link's name stays "MyVGC". -->
            <img src="/favicon.svg" alt="" width="24" height="24" class="rounded-[22%]" />
            MyVGC
          </NuxtLink>
          <EnvironmentBadge />
        </div>
        <!-- As tall as the Display options button, so the header keeps its height on the pages
             without it (DEV-192). -->
        <div class="flex min-h-11 items-center gap-1">
          <span
            v-if="!online"
            class="text-muted-foreground inline-flex items-center gap-1 px-1 text-xs"
            data-testid="offline"
          >
            <CloudOffIcon class="size-3.5" aria-hidden="true" /> Offline
          </span>
          <DisplayOptionsButton />
          <!-- On a phone the drawer holds these instead (MYVGC-931, MYVGC-937). -->
          <div class="hidden items-center gap-1 md:flex">
            <ThemePicker class="mx-1" shape="unslanted" />
            <AccountMenu />
          </div>
        </div>
      </div>
      <nav aria-label="Main" class="mx-auto hidden w-full max-w-7xl overflow-x-auto px-2 md:block">
        <ul class="flex gap-1">
          <li v-for="area in AREAS" :key="area.to">
            <NuxtLink
              :to="area.to"
              :aria-current="isInArea(route.path, area.to) ? 'page' : undefined"
              class="label-caps text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground focus-visible:ring-ring/50 flex min-h-11 items-center border-b-4 border-transparent px-2 text-base font-semibold whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-inset sm:px-3"
            >
              {{ area.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </header>
    <main
      class="relative mx-auto w-full min-w-0 flex-1"
      :class="[
        split ? 'min-h-0' : sidebar ? 'p-6' : 'p-4',
        sidebar ? 'max-w-[96rem]' : 'max-w-7xl',
        { 'pb-24': shownBar && !split },
      ]"
    >
      <!-- Without the header, Display options sits at the top right of the page it changes. -->
      <div v-if="sidebar" class="page-options bg-background absolute top-4 right-6 z-20">
        <DisplayOptionsButton />
      </div>
      <slot />
    </main>
    <SyncBar v-if="shownBar" :bar="shownBar" :online="online" />
    <ChangesSheet />
  </div>
</template>
