<script setup lang="ts">
// PROTOTYPE (MYVGC-966): the desktop sidebar that replaces the header.
import {
  BookOpenIcon,
  ChartColumnIcon,
  ChevronDownIcon,
  CircleUserIcon,
  PaletteIcon,
  RotateCcwIcon,
  CloudOffIcon,
  LayoutDashboardIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  SwordsIcon,
  TrophyIcon,
  UsersIcon,
} from '@lucide/vue'
import { isInArea } from '@/lib/areas'
import {
  dashboardPath,
  opponentsPath,
  pokedexPath,
  pokedexTypesPath,
  statisticsPath,
  teamsPath,
  tournamentsPath,
} from '@/lib/paths'
import { readStored, writeStored } from '@/lib/storage'
import type { PokedexTabKind } from '@/composables/usePokedexTab'

defineProps<{ online: boolean }>()

const { palette } = useTheme()
const { setNewLayout } = useDesktopShell()
const route = useRoute()
const tab = usePokedexTab()

const COLLAPSED_KEY = 'myvgc:prototype-sidebar'
const collapsed = ref(readStored(COLLAPSED_KEY) === 'collapsed')
function toggle() {
  collapsed.value = !collapsed.value
  writeStored(COLLAPSED_KEY, collapsed.value ? 'collapsed' : 'open')
}

const GROUPS = [
  {
    label: 'Compete',
    links: [
      { to: dashboardPath, label: 'Dashboard', icon: LayoutDashboardIcon },
      { to: tournamentsPath, label: 'Tournaments', icon: TrophyIcon },
      { to: teamsPath, label: 'Teams', icon: UsersIcon },
      { to: opponentsPath, label: 'Opponents', icon: SwordsIcon },
    ],
  },
  { label: 'Review', links: [{ to: statisticsPath, label: 'Statistics', icon: ChartColumnIcon }] },
  { label: 'Reference', links: [{ to: pokedexPath, label: 'Pokédex', icon: BookOpenIcon }] },
]
const POKEDEX_LINKS: { kind: PokedexTabKind; label: string }[] = [
  { kind: 'species', label: 'Pokémon' },
  { kind: 'moves', label: 'Moves' },
  { kind: 'items', label: 'Items' },
  { kind: 'abilities', label: 'Abilities' },
]
function openTab(kind: PokedexTabKind) {
  tab.value = kind
  navigateTo(pokedexPath)
}

// The Pokédex sub page the User is on: an entry's address says which, and on the Pokédex itself
// it is the list's open tab.
const current = computed<PokedexTabKind | 'types' | null>(() => {
  if (!isInArea(route.path, pokedexPath)) return null
  const segment = route.path.split('/')[2]
  if (!segment) return tab.value
  return segment === 'types' ? 'types' : (segment as PokedexTabKind)
})

const POKEDEX_KEY = 'myvgc:prototype-pokedex'
const pokedexOpen = ref(readStored(POKEDEX_KEY) === 'open' || current.value !== null)
function togglePokedex() {
  pokedexOpen.value = !pokedexOpen.value
  writeStored(POKEDEX_KEY, pokedexOpen.value ? 'open' : 'closed')
}
// Arriving in the Pokédex from elsewhere opens the sub pages, so the current one shows.
watch(
  () => isInArea(route.path, pokedexPath),
  (inside) => {
    if (inside) pokedexOpen.value = true
  },
)

const LINK =
  'nav-label text-muted-foreground hover:text-foreground aria-[current=page]:border-l-primary aria-[current=page]:bg-secondary aria-[current=page]:text-foreground aria-[current=page]:font-bold focus-visible:outline-ring flex min-h-10 w-full items-center gap-2.5 border-l-4 border-transparent px-3 text-lg focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid [&_svg]:size-4 [&_svg]:shrink-0'
const SUBLINK =
  'text-muted-foreground hover:text-foreground aria-[current=page]:border-l-primary aria-[current=page]:bg-secondary aria-[current=page]:text-foreground aria-[current=page]:font-bold focus-visible:outline-ring flex min-h-8 w-full items-center border-l-4 border-transparent pl-9 text-sm focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid'
const FOOT =
  'text-muted-foreground hover:text-foreground focus-visible:outline-ring flex min-h-10 w-full items-center gap-2.5 px-4 text-sm focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid [&_svg]:size-4 [&_svg]:shrink-0'
</script>

<template>
  <aside
    class="site-header sticky top-0 flex h-dvh shrink-0 flex-col gap-3 overflow-y-auto border-r py-3"
    :class="collapsed ? 'w-16' : 'w-60'"
    :data-palette="palette"
    data-mode="dark"
    aria-label="Sidebar"
  >
    <NuxtLink
      :to="dashboardPath"
      class="wordmark flex min-h-9 items-center gap-1.5 px-4"
      :class="{ 'justify-center px-0': collapsed }"
      aria-label="MyVGC"
    >
      <img src="/favicon.svg" alt="" width="24" height="24" class="rounded-[22%]" />
      <span v-if="!collapsed">MyVGC</span>
    </NuxtLink>
    <EnvironmentBadge v-if="!collapsed" class="mx-3 self-start" />

    <nav aria-label="Main" class="flex flex-col gap-3">
      <div v-for="group in GROUPS" :key="group.label">
        <p v-if="!collapsed" class="label-caps text-muted-foreground border-t px-3 pt-2 text-xs">
          {{ group.label }}
        </p>
        <ul class="flex flex-col">
          <li v-for="link in group.links" :key="link.to" class="flex items-stretch">
            <NuxtLink
              :to="link.to"
              :title="link.label"
              :aria-label="link.label"
              :aria-current="
                isInArea(route.path, link.to) &&
                !(link.to === pokedexPath && pokedexOpen && !collapsed)
                  ? 'page'
                  : undefined
              "
              :class="[LINK, { 'justify-center': collapsed }]"
            >
              <component :is="link.icon" aria-hidden="true" />
              <span v-if="!collapsed">{{ link.label }}</span>
            </NuxtLink>
            <button
              v-if="link.to === pokedexPath && !collapsed"
              type="button"
              class="text-muted-foreground hover:text-foreground focus-visible:outline-ring flex w-11 shrink-0 items-center justify-center focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid"
              :aria-expanded="pokedexOpen"
              aria-controls="pokedex-links"
              aria-label="Pokédex pages"
              @click="togglePokedex"
            >
              <ChevronDownIcon
                class="size-4 transition-transform motion-reduce:transition-none"
                :class="{ '-rotate-90': !pokedexOpen }"
                aria-hidden="true"
              />
            </button>
          </li>
        </ul>
        <ul v-if="group.label === 'Reference' && !collapsed && pokedexOpen" id="pokedex-links">
          <li v-for="p in POKEDEX_LINKS" :key="p.kind">
            <button
              type="button"
              :class="SUBLINK"
              :aria-current="current === p.kind ? 'page' : undefined"
              @click="openTab(p.kind)"
            >
              {{ p.label }}
            </button>
          </li>
          <li>
            <NuxtLink
              :to="pokedexTypesPath"
              :class="SUBLINK"
              :aria-current="current === 'types' ? 'page' : undefined"
              >Types</NuxtLink
            >
          </li>
        </ul>
      </div>
    </nav>

    <div class="mt-auto flex flex-col gap-1 border-t pt-2">
      <span
        v-if="!online"
        class="text-muted-foreground inline-flex items-center gap-1 px-4 text-xs"
      >
        <CloudOffIcon class="size-3.5" aria-hidden="true" />
        <span v-if="!collapsed">Offline</span>
      </span>
      <template v-if="!collapsed">
        <ThemePicker class="px-3" shape="unslanted" />
        <AccountMenu class="mx-1 self-start" />
        <button type="button" :class="FOOT" @click="setNewLayout(false)">
          <RotateCcwIcon aria-hidden="true" /> Current layout
        </button>
      </template>
      <!-- The theme and account controls need the width, so their icons open the sidebar. -->
      <template v-else>
        <button
          type="button"
          :class="[FOOT, 'justify-center px-0']"
          title="Theme"
          aria-label="Theme"
          @click="toggle"
        >
          <PaletteIcon aria-hidden="true" />
        </button>
        <button
          type="button"
          :class="[FOOT, 'justify-center px-0']"
          title="Account"
          aria-label="Account"
          @click="toggle"
        >
          <CircleUserIcon aria-hidden="true" />
        </button>
        <button
          type="button"
          :class="[FOOT, 'justify-center px-0']"
          title="Current layout"
          aria-label="Current layout"
          @click="setNewLayout(false)"
        >
          <RotateCcwIcon aria-hidden="true" />
        </button>
      </template>
      <button
        type="button"
        :class="[FOOT, 'border-t', { 'justify-center px-0': collapsed }]"
        :title="collapsed ? 'Show labels' : 'Hide labels'"
        :aria-label="collapsed ? 'Show labels' : 'Hide labels'"
        :aria-expanded="!collapsed"
        @click="toggle"
      >
        <component :is="collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon" aria-hidden="true" />
        <span v-if="!collapsed">Hide labels</span>
      </button>
    </div>
  </aside>
</template>
