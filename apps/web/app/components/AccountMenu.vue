<script setup lang="ts">
import { adminPath, settingsPagePath } from '@/lib/paths'
import { useOnline } from '@vueuse/core'
import { ChevronDownIcon, LogOutIcon, SettingsIcon, ShieldIcon, UserIcon } from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'

// The header's menu for the logged-in User: Settings, Admin and Log out. On a phone
// MainMenuDrawer holds them instead. With no connection, the
// User is the last known one saved on the device (ADR 17). Admin shows to an Admin or the
// Superadmin, and only online, since the role comes from the live session (DEV-452).
// `iconOnly` is the collapsed sidebar's: the icon alone, with the menu beside it.
const props = defineProps<{ iconOnly?: boolean }>()
const user = useCurrentUser()
const logOut = useLogOut()
const sessionAdmin = useSessionAdmin()
const online = useOnline()

const MENU_ITEM = 'menu-item'
</script>

<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger as-child>
      <Button
        variant="ghost"
        shape="unslanted-flat"
        :size="props.iconOnly ? 'icon' : 'sm'"
        class="min-w-0"
        aria-label="Account"
        :title="props.iconOnly ? 'Account' : undefined"
      >
        <UserIcon aria-hidden="true" />
        <span
          v-if="user && !props.iconOnly"
          class="font-sans max-w-56 truncate text-sm font-medium tracking-normal normal-case not-italic"
          data-testid="current-user"
        >
          {{ user.email }}
        </span>
        <ChevronDownIcon v-if="!props.iconOnly" class="text-muted-foreground" aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        :side="props.iconOnly ? 'right' : 'bottom'"
        align="end"
        :side-offset="4"
        class="overlay-box z-30 min-w-40 overflow-hidden"
      >
        <DropdownMenuItem :class="MENU_ITEM" @select="navigateTo(settingsPagePath)">
          <SettingsIcon aria-hidden="true" /> Settings
        </DropdownMenuItem>
        <DropdownMenuItem
          v-if="sessionAdmin && online"
          :class="MENU_ITEM"
          @select="navigateTo(adminPath)"
        >
          <ShieldIcon aria-hidden="true" /> Admin
        </DropdownMenuItem>
        <DropdownMenuItem :class="MENU_ITEM" @select="logOut()">
          <LogOutIcon aria-hidden="true" /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
