<script setup lang="ts">
import { SETTINGS_SECTIONS, settingsSection } from '@/lib/sections'

useHead({ title: 'Settings · MyVGC' })

// Account settings are kept on the User; Device settings in this browser (see CONTEXT.md).
const user = useCurrentUser()
const logOut = useLogOut()

// Like the Admin page, one section shows at a time, chosen from a side menu through
// `?section=account|player-details|your-data|appearance`. Plain `/settings` stays `/settings`: with
// no (or an unknown) section, Account shows without rewriting the address. An older
// `/settings#player-details` link still opens its section; `?section=` wins when both are there.
// All four sections stay mounted and the unpicked ones are hidden, so an edit in progress survives
// a switch.
const route = useRoute()
const section = computed(() =>
  settingsSection(
    typeof route.query.section === 'string' ? route.query.section : undefined,
    route.hash,
  ),
)
</script>

<template>
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-6">
    <h1 class="text-2xl font-semibold">Settings</h1>

    <div class="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
      <SectionMenu label="Settings sections" :sections="SETTINGS_SECTIONS" :picked="section" />

      <div class="flex w-full max-w-3xl min-w-0 flex-1 flex-col gap-8">
        <section
          v-show="section === 'account'"
          id="account"
          aria-labelledby="account-heading"
          class="flex flex-col gap-4"
        >
          <h2 id="account-heading" class="text-lg font-semibold">Account</h2>
          <div class="flex flex-col gap-1">
            <p class="text-sm font-medium">Email</p>
            <p class="text-muted-foreground text-sm break-all" data-testid="settings-email">
              {{ user?.email }}
            </p>
          </div>
          <div class="flex flex-col gap-3">
            <h3 class="font-medium">Change password</h3>
            <ChangePasswordForm />
          </div>
          <div>
            <Button variant="outline" @click="logOut">Log out</Button>
          </div>
        </section>

        <section
          v-show="section === 'player-details'"
          id="player-details"
          aria-labelledby="player-details-heading"
          class="flex flex-col gap-4"
        >
          <div class="flex flex-col gap-1">
            <h2 id="player-details-heading" class="text-lg font-semibold">Player details</h2>
            <p class="text-muted-foreground text-sm">
              Written onto your Teamsheets. All optional. With your Date of Birth, your Age Division
              is worked out for each Season.
            </p>
          </div>
          <PlayerDetailsForm />
        </section>

        <section
          v-show="section === 'your-data'"
          id="your-data"
          aria-labelledby="your-data-heading"
          class="flex flex-col gap-4"
        >
          <div class="flex flex-col gap-1">
            <h2 id="your-data-heading" class="text-lg font-semibold">Your data</h2>
            <p class="text-muted-foreground text-sm">
              Download all of your Teams, Tournaments, Rounds and Opponents as one file, and import
              it into another MyVGC install, hosted or self-hosted. Your email and password are
              never in it.
            </p>
          </div>
          <DataExportImport />
          <ClearDeviceData />
        </section>

        <section
          v-show="section === 'appearance'"
          id="appearance"
          aria-labelledby="appearance-heading"
          class="flex flex-col gap-4"
        >
          <div class="flex flex-col gap-1">
            <h2 id="appearance-heading" class="text-lg font-semibold">Appearance</h2>
            <p class="text-muted-foreground text-sm">Saved on this device only.</p>
          </div>
          <ThemePicker />
        </section>

        <footer class="text-muted-foreground flex flex-col gap-1 border-t pt-4 text-xs">
          <p>
            Pokémon and Pokémon images are © Nintendo, Creatures, GAME FREAK and The Pokémon
            Company. MyVGC is not affiliated with them.
          </p>
          <p>
            Sprites and icons from
            <a
              href="https://github.com/PokeAPI/sprites"
              target="_blank"
              rel="noopener noreferrer"
              class="underline underline-offset-2"
              >PokeAPI</a
            >
          </p>
        </footer>
      </div>
    </div>
  </div>
</template>
