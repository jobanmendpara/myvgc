<script setup lang="ts">
import {
  BookOpenIcon,
  ChartColumnIcon,
  ChevronDownIcon,
  CloudOffIcon,
  LayoutDashboardIcon,
  PaletteIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  SwordsIcon,
  TrophyIcon,
  UsersIcon,
} from '@lucide/vue'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { AREA_GROUPS, isInArea, pokedexSubPage } from '@/lib/areas'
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
import { POKEDEX_TABS, type PokedexTabKind } from '@/composables/usePokedexTab'

// The desktop layout's sidebar, in place of the header from `xl` (MYVGC-967): the main areas in
// groups, then what the header holds. Collapsed, it is a rail of icons.
defineProps<{ online: boolean }>()

const { palette } = useTheme()
const { collapsed, toggleCollapsed } = useSidebarLayout()
const route = useRoute()
const tab = usePokedexTab()

const ICONS: Record<string, Component> = {
  [dashboardPath]: LayoutDashboardIcon,
  [tournamentsPath]: TrophyIcon,
  [teamsPath]: UsersIcon,
  [opponentsPath]: SwordsIcon,
  [statisticsPath]: ChartColumnIcon,
  [pokedexPath]: BookOpenIcon,
}

// The Pokédex's tabs share one address, so each is a button that opens its tab there.
function openTab(kind: PokedexTabKind) {
  tab.value = kind
  navigateTo(pokedexPath)
}
const subPage = computed(() => pokedexSubPage(route.path, tab.value))

// The sub pages fold under the Pokédex, and open when the User arrives there.
const POKEDEX_KEY = 'myvgc-sidebar-pokedex'
const inPokedex = computed(() => subPage.value !== null)
const pokedexOpen = ref(inPokedex.value || readStored(POKEDEX_KEY) === 'open')
function togglePokedex() {
  pokedexOpen.value = !pokedexOpen.value
  writeStored(POKEDEX_KEY, pokedexOpen.value ? 'open' : 'closed')
}
watch(inPokedex, (inside) => {
  if (inside) pokedexOpen.value = true
})

// Where the User is has one mark: on the sub page when it shows, else on the area.
const isCurrent = (to: string) =>
  isInArea(route.path, to) && !(to === pokedexPath && pokedexOpen.value && !collapsed.value)

const FOCUS =
  'focus-visible:outline-ring focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid'
const ITEM = `text-muted-foreground hover:text-foreground aria-[current=page]:border-l-primary aria-[current=page]:bg-secondary aria-[current=page]:text-foreground aria-[current=page]:font-bold flex w-full items-center border-l-4 border-transparent ${FOCUS}`
const LINK = `nav-label ${ITEM} min-h-11 gap-2.5 px-3 text-lg [&_svg]:size-4 [&_svg]:shrink-0`
const SUBLINK = `${ITEM} min-h-9 pl-9 text-sm`
const FOOT = `text-muted-foreground hover:text-foreground flex min-h-11 w-full items-center gap-2.5 px-4 text-sm [&_svg]:size-4 [&_svg]:shrink-0 ${FOCUS}`
</script>

<template>
  <aside
    class="site-header sticky top-0 flex h-dvh shrink-0 flex-col gap-3 overflow-x-hidden overflow-y-auto border-r py-3"
    :class="collapsed ? 'w-16' : 'w-60'"
    :data-palette="palette"
    data-mode="dark"
    aria-label="Sidebar"
  >
    <NuxtLink
      :to="dashboardPath"
      class="wordmark flex min-h-9 shrink-0 items-center gap-1.5"
      :class="collapsed ? 'justify-center' : 'px-4'"
      aria-label="MyVGC"
    >
      <img src="/favicon.svg" alt="" width="24" height="24" class="rounded-[22%]" />
      <span v-if="!collapsed">MyVGC</span>
    </NuxtLink>
    <EnvironmentBadge
      class="shrink-0"
      :class="collapsed ? 'mx-1 self-center' : 'mx-4 self-start'"
    />

    <!-- On a short screen the areas scroll, so the controls below stay in reach. -->
    <nav aria-label="Main" class="flex min-h-44 flex-1 flex-col gap-3 overflow-y-auto">
      <div
        v-for="group in AREA_GROUPS"
        :key="group.label"
        class="shrink-0"
        :class="{ 'border-t pt-2': collapsed }"
      >
        <p v-if="!collapsed" class="label-caps text-muted-foreground border-t px-4 pt-2 text-xs">
          {{ group.label }}
        </p>
        <ul class="flex flex-col">
          <li v-for="area in group.areas" :key="area.to">
            <div class="flex items-stretch">
              <NuxtLink
                :to="area.to"
                :title="collapsed ? area.label : undefined"
                :aria-label="collapsed ? area.label : undefined"
                :aria-current="isCurrent(area.to) ? 'page' : undefined"
                :class="[LINK, { 'justify-center': collapsed }]"
              >
                <component :is="ICONS[area.to]" aria-hidden="true" />
                <span v-if="!collapsed">{{ area.label }}</span>
              </NuxtLink>
              <button
                v-if="area.to === pokedexPath && !collapsed"
                type="button"
                class="text-muted-foreground hover:text-foreground flex w-11 shrink-0 items-center justify-center"
                :class="FOCUS"
                :aria-expanded="pokedexOpen"
                aria-controls="sidebar-pokedex"
                aria-label="Pokédex pages"
                @click="togglePokedex"
              >
                <ChevronDownIcon
                  class="size-4 transition-transform motion-reduce:transition-none"
                  :class="{ '-rotate-90': !pokedexOpen }"
                  aria-hidden="true"
                />
              </button>
            </div>
            <ul v-if="area.to === pokedexPath && !collapsed && pokedexOpen" id="sidebar-pokedex">
              <li v-for="page in POKEDEX_TABS" :key="page.kind">
                <button
                  type="button"
                  :class="SUBLINK"
                  :aria-current="subPage === page.kind ? 'page' : undefined"
                  @click="openTab(page.kind)"
                >
                  {{ page.label }}
                </button>
              </li>
              <li>
                <NuxtLink
                  :to="pokedexTypesPath"
                  :class="SUBLINK"
                  :aria-current="subPage === 'types' ? 'page' : undefined"
                >
                  Types
                </NuxtLink>
              </li>
            </ul>
          </li>
        </ul>
      </div>
    </nav>

    <div class="mt-auto flex shrink-0 flex-col gap-1 border-t pt-2">
      <span
        v-if="!online"
        class="text-muted-foreground flex items-center gap-1.5 text-xs"
        :class="collapsed ? 'justify-center py-2' : 'px-4'"
        :title="collapsed ? 'Offline' : undefined"
        data-testid="offline"
      >
        <CloudOffIcon class="size-3.5" aria-hidden="true" />
        <span :class="{ 'sr-only': collapsed }">Offline</span>
      </span>
      <!-- The theme picker needs more than the rail's width, so there it opens beside it. -->
      <PopoverRoot v-if="collapsed">
        <PopoverTrigger :class="[FOOT, 'justify-center px-0']" title="Theme" aria-label="Theme">
          <PaletteIcon aria-hidden="true" />
        </PopoverTrigger>
        <PopoverPortal>
          <PopoverContent
            side="right"
            align="end"
            :side-offset="4"
            aria-label="Theme"
            class="overlay-box z-30 p-3"
          >
            <ThemePicker shape="unslanted" />
          </PopoverContent>
        </PopoverPortal>
      </PopoverRoot>
      <ThemePicker v-else class="px-4" shape="unslanted" compact />
      <div class="flex" :class="{ 'justify-center': collapsed }">
        <AccountMenu sidebar :icon-only="collapsed" />
      </div>
      <button
        type="button"
        :class="[FOOT, 'border-t', { 'justify-center px-0': collapsed }]"
        :title="collapsed ? 'Show labels' : undefined"
        :aria-label="collapsed ? 'Show labels' : undefined"
        @click="toggleCollapsed"
      >
        <component :is="collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon" aria-hidden="true" />
        <span v-if="!collapsed">Hide labels</span>
      </button>
    </div>
  </aside>
</template>
