<script setup lang="ts">
import { adminPath, settingsPagePath } from '@/lib/paths'
import { useMediaQuery, useOnline } from '@vueuse/core'
import { LogOutIcon, MenuIcon, SettingsIcon, ShieldIcon } from '@lucide/vue'
import { AREAS, isInArea } from '@/lib/areas'

// On a phone (below `md`), the header's burger button and the drawer it opens: the main areas,
// then what the header holds on wider screens: the theme picker (MYVGC-937) and the Account
// menu's items (MYVGC-931), here a row of icons named only for screen readers. As there, Admin shows to an
// Admin or the Superadmin, and only online, since the role comes from the live session (DEV-452).
const user = useCurrentUser()
const logOut = useLogOut()
const sessionAdmin = useSessionAdmin()
const online = useOnline()
const route = useRoute()

const open = ref(false)
const close = () => (open.value = false)
// The drawer also closes when the page changes under it, such as with Back, and when the screen
// grows past a phone's, where the button that opens it is gone.
watch(() => route.fullPath, close)
const wider = useMediaQuery('(min-width: 768px)')
watch(wider, close)

function leave() {
  close()
  logOut()
}

const LINK =
  'nav-label text-muted-foreground hover:text-foreground aria-[current=page]:border-l-primary aria-[current=page]:bg-secondary aria-[current=page]:text-foreground aria-[current=page]:font-bold focus-visible:outline-ring flex min-h-11 w-full items-center gap-2.5 border-l-4 border-transparent px-3 text-lg focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid [&_svg]:size-4'
// An account action is an icon in a row, so the current page's bar is under it, not beside it.
const ICON_LINK =
  'text-muted-foreground hover:text-foreground aria-[current=page]:border-b-primary aria-[current=page]:bg-secondary aria-[current=page]:text-foreground focus-visible:outline-ring flex size-11 items-center justify-center border-b-4 border-transparent focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid [&_svg]:size-5'
</script>

<template>
  <Sheet v-model:open="open">
    <SheetTrigger as-child>
      <Button
        variant="ghost"
        shape="unslanted-flat"
        size="icon"
        class="md:hidden"
        aria-label="Menu"
      >
        <MenuIcon class="size-5" aria-hidden="true" />
      </Button>
    </SheetTrigger>
    <SheetContent
      side="left"
      :aria-describedby="undefined"
      class="w-72 max-w-[85vw] gap-2 overflow-y-auto px-2 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
    >
      <SheetTitle class="bg-secondary -mx-2 -mt-4 border-b px-5 py-3.5">Menu</SheetTitle>
      <nav aria-label="Main" class="pt-2">
        <ul class="flex flex-col">
          <li v-for="area in AREAS" :key="area.to">
            <NuxtLink
              :to="area.to"
              :aria-current="isInArea(route.path, area.to) ? 'page' : undefined"
              :class="LINK"
              @click="close"
            >
              {{ area.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
      <div class="mt-auto flex flex-col gap-1 border-t pt-2">
        <ThemePicker class="px-1 py-1 min-[360px]:px-3" shape="unslanted-flat" />
        <p v-if="user" class="text-muted-foreground truncate px-3 py-1 text-xs">
          {{ user.email }}
        </p>
        <div class="flex gap-2 px-1">
          <NuxtLink
            :to="settingsPagePath"
            aria-label="Settings"
            title="Settings"
            :aria-current="isInArea(route.path, settingsPagePath) ? 'page' : undefined"
            :class="ICON_LINK"
            @click="close"
          >
            <SettingsIcon aria-hidden="true" />
          </NuxtLink>
          <NuxtLink
            v-if="sessionAdmin && online"
            :to="adminPath"
            aria-label="Admin"
            title="Admin"
            :aria-current="isInArea(route.path, adminPath) ? 'page' : undefined"
            :class="ICON_LINK"
            @click="close"
          >
            <ShieldIcon aria-hidden="true" />
          </NuxtLink>
          <button
            type="button"
            aria-label="Log out"
            title="Log out"
            :class="[ICON_LINK, 'ml-auto']"
            @click="leave"
          >
            <LogOutIcon aria-hidden="true" />
          </button>
        </div>
      </div>
    </SheetContent>
  </Sheet>
</template>
