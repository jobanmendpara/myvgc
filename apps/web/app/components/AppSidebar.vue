<script setup lang="ts">
// PROTOTYPE (MYVGC-966): the desktop sidebar that replaces the header.
import {
  BookOpenIcon,
  ChartColumnIcon,
  CloudOffIcon,
  LayoutDashboardIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PlusIcon,
  SwordsIcon,
  TrophyIcon,
  UsersIcon,
} from '@lucide/vue'
import { isInArea } from '@/lib/areas'
import {
  dashboardPath,
  newTeamPath,
  newTournamentPath,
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

const LINK =
  'nav-label text-muted-foreground hover:text-foreground aria-[current=page]:border-l-primary aria-[current=page]:bg-secondary aria-[current=page]:text-foreground aria-[current=page]:font-bold focus-visible:outline-ring flex min-h-10 w-full items-center gap-2.5 border-l-4 border-transparent px-3 text-lg focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid [&_svg]:size-4 [&_svg]:shrink-0'
const SUBLINK =
  'text-muted-foreground hover:text-foreground focus-visible:outline-ring flex min-h-8 w-full items-center pl-10 text-sm focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid'
</script>

<template>
  <aside
    class="site-header sticky top-0 flex h-dvh shrink-0 flex-col gap-3 overflow-y-auto border-r py-3"
    :class="collapsed ? 'w-16' : 'w-60'"
    :data-palette="palette"
    data-mode="dark"
    aria-label="Sidebar"
  >
    <div class="flex items-center justify-between gap-2 px-3">
      <NuxtLink v-if="!collapsed" :to="dashboardPath" class="wordmark flex items-center gap-1.5">
        <img src="/favicon.svg" alt="" width="24" height="24" class="rounded-[22%]" />
        MyVGC
      </NuxtLink>
      <Button
        variant="ghost"
        shape="unslanted-flat"
        size="icon-sm"
        :aria-label="collapsed ? 'Open the sidebar' : 'Collapse the sidebar'"
        @click="toggle"
      >
        <component :is="collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon" aria-hidden="true" />
      </Button>
    </div>
    <EnvironmentBadge v-if="!collapsed" class="mx-3 self-start" />

    <div v-if="!collapsed" class="flex flex-col gap-2 px-3">
      <Button size="sm" @click="navigateTo(newTournamentPath)">
        <PlusIcon aria-hidden="true" /> Tournament
      </Button>
      <Button size="sm" variant="outline" @click="navigateTo(newTeamPath)">
        <PlusIcon aria-hidden="true" /> Team
      </Button>
    </div>

    <nav aria-label="Main" class="flex flex-col gap-3">
      <div v-for="group in GROUPS" :key="group.label">
        <p v-if="!collapsed" class="label-caps text-muted-foreground border-t px-3 pt-2 text-xs">
          {{ group.label }}
        </p>
        <ul class="flex flex-col">
          <li v-for="link in group.links" :key="link.to">
            <NuxtLink
              :to="link.to"
              :title="link.label"
              :aria-label="link.label"
              :aria-current="isInArea(route.path, link.to) ? 'page' : undefined"
              :class="[LINK, { 'justify-center': collapsed }]"
            >
              <component :is="link.icon" aria-hidden="true" />
              <span v-if="!collapsed">{{ link.label }}</span>
            </NuxtLink>
          </li>
        </ul>
        <ul v-if="group.label === 'Reference' && !collapsed">
          <li v-for="p in POKEDEX_LINKS" :key="p.kind">
            <button type="button" :class="SUBLINK" @click="openTab(p.kind)">{{ p.label }}</button>
          </li>
          <li><NuxtLink :to="pokedexTypesPath" :class="SUBLINK">Types</NuxtLink></li>
        </ul>
      </div>
    </nav>

    <div class="mt-auto flex flex-col items-start gap-2 border-t px-3 pt-3">
      <span v-if="!online" class="text-muted-foreground inline-flex items-center gap-1 text-xs">
        <CloudOffIcon class="size-3.5" aria-hidden="true" />
        <span v-if="!collapsed">Offline</span>
      </span>
      <DisplayOptionsButton />
      <template v-if="!collapsed">
        <ThemePicker shape="unslanted" />
        <AccountMenu />
        <button
          type="button"
          class="text-muted-foreground text-xs underline"
          @click="setNewLayout(false)"
        >
          Prototype: show current layout
        </button>
      </template>
    </div>
  </aside>
</template>
