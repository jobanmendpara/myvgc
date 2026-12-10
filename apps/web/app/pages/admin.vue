<script setup lang="ts">
import type { CalendarRegulation, Season } from '@myvgc/core/schema'
import { useOnline } from '@vueuse/core'
import { ChevronRightIcon, PlusIcon } from '@lucide/vue'
import { type AdminSectionKey, adminSection, availableAdminSections } from '@/lib/admin-sections'
import { formatDates } from '@/lib/format'

// The Admin page (ADR 38): an Admin or the Superadmin edits the install's Regulations and Seasons
// (ADR 39, DEV-433). It shows one section at a time, chosen from a side menu through `?section=`;
// Users, where Admin is granted and revoked, is for the Superadmin only. Online only; edits go
// straight to the API, never through the outbox.
definePageMeta({ middleware: 'admin' })
useHead({ title: 'Admin · MyVGC' })

const online = useOnline()
const sessionAdmin = useSessionAdmin()
const superadmin = useSessionSuperadmin()
// A revoked Admin leaves as soon as the session says so, such as when the window regains focus.
watch(sessionAdmin, (admin) => {
  if (!admin) void navigateTo('/dashboard')
})
const calendar = useCalendar()

const regulations = computed(() => [...(calendar.data.value?.regulations ?? [])].reverse())
const seasons = computed(() => [...(calendar.data.value?.seasons ?? [])].reverse())
const current = computed(() => calendar.data.value?.currentRegulation)

/** "19 Sept 2026 – 2 Dec 2026", or "from 19 Sept 2026" with no end yet. */
const dates = (entry: { start: string; end?: string }) =>
  entry.end ? formatDates(entry.start, entry.end) : `from ${formatDates(entry.start)}`

const regulationOpen = ref(false)
const editedRegulation = ref<CalendarRegulation>()
function openRegulation(regulation?: CalendarRegulation) {
  editedRegulation.value = regulation
  regulationOpen.value = true
}

const seasonOpen = ref(false)
const editedSeason = ref<Season>()
function openSeason(season?: Season) {
  editedSeason.value = season
  seasonOpen.value = true
}

// The side menu picks which section shows, `?section=regulations|seasons|users`, kept in the
// address like the dashboard's filters so it survives a reload. Plain `/admin` stays `/admin`: with
// no (or an unknown, or unavailable) section, the first one shows without rewriting the address.
const route = useRoute()
const sections = computed(() => availableAdminSections(superadmin.value))
const section = computed(() =>
  adminSection(
    typeof route.query.section === 'string' ? route.query.section : undefined,
    superadmin.value,
  ),
)
const sectionTo = (key: AdminSectionKey) => ({ query: { ...route.query, section: key } })

const ROW =
  'hover:bg-muted focus-visible:ring-ring flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset'
</script>

<template>
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-6">
    <h1 class="text-2xl font-semibold">Admin</h1>

    <p v-if="!online" class="text-muted-foreground text-sm" role="status">
      Online only. Connect to change the calendar{{ superadmin ? ' or Users' : '' }}.
    </p>
    <Alert v-if="calendar.isError.value && !calendar.data.value" variant="destructive" role="alert">
      <AlertDescription
        >Couldn't load the calendar. Check your connection and try again.</AlertDescription
      >
    </Alert>

    <!-- A side menu from `md` up; on a phone the same links become a row along the top,
         like the app's own navigation, so the content keeps the full width. -->
    <div class="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
      <nav aria-label="Admin sections" class="shrink-0 md:sticky md:top-4 md:w-48">
        <ul class="flex border-b md:flex-col md:gap-1 md:border-b-0">
          <li v-for="item in sections" :key="item.key" class="flex-1 md:flex-none">
            <NuxtLink
              :to="sectionTo(item.key)"
              replace
              :aria-current="section === item.key ? 'page' : undefined"
              class="text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground focus-visible:ring-ring/50 md:aria-[current=page]:bg-muted flex min-h-11 items-center justify-center border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 md:min-h-9 md:justify-start md:rounded-md md:border-b-0"
            >
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <div class="flex w-full max-w-3xl min-w-0 flex-1 flex-col gap-8">
        <section
          v-if="section === 'regulations'"
          aria-labelledby="regulations-heading"
          class="flex flex-col gap-4"
        >
          <div class="flex flex-col gap-1">
            <h2 id="regulations-heading" class="text-lg font-semibold">Regulations</h2>
            <p class="text-muted-foreground text-sm">
              New Teams and Tournaments start in the Regulation in force on their date.
            </p>
          </div>
          <ul class="divide-y rounded-md border" aria-labelledby="regulations-heading">
            <li v-for="regulation in regulations" :key="regulation.regulation">
              <button type="button" :class="ROW" @click="openRegulation(regulation)">
                <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span class="flex flex-wrap items-center gap-2">
                    <span class="font-medium break-all">{{ regulation.regulation }}</span>
                    <Badge v-if="regulation.regulation === current">Current</Badge>
                    <Badge v-if="!regulation.checked" variant="outline">Not checked</Badge>
                  </span>
                  <span class="text-muted-foreground text-sm">{{ dates(regulation) }}</span>
                </span>
                <ChevronRightIcon
                  class="text-muted-foreground size-4 shrink-0"
                  aria-hidden="true"
                />
              </button>
            </li>
          </ul>
          <div>
            <Button variant="outline" :disabled="!online" @click="openRegulation()">
              <PlusIcon aria-hidden="true" /> Add Regulation
            </Button>
          </div>
        </section>

        <section
          v-if="section === 'seasons'"
          aria-labelledby="seasons-heading"
          class="flex flex-col gap-4"
        >
          <div class="flex flex-col gap-1">
            <h2 id="seasons-heading" class="text-lg font-semibold">Seasons</h2>
            <p class="text-muted-foreground text-sm">
              Changing Season dates can move Tournaments into another Season.
            </p>
          </div>
          <ul class="divide-y rounded-md border" aria-labelledby="seasons-heading">
            <li v-for="season in seasons" :key="season.id">
              <button type="button" :class="ROW" @click="openSeason(season)">
                <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span class="flex flex-wrap items-center gap-2">
                    <span class="font-medium">{{ season.name }}</span>
                    <Badge v-if="season.partial" variant="secondary">Partial</Badge>
                  </span>
                  <span class="text-muted-foreground text-sm">{{ dates(season) }}</span>
                </span>
                <ChevronRightIcon
                  class="text-muted-foreground size-4 shrink-0"
                  aria-hidden="true"
                />
              </button>
            </li>
          </ul>
          <div>
            <Button variant="outline" :disabled="!online" @click="openSeason()">
              <PlusIcon aria-hidden="true" /> Add Season
            </Button>
          </div>
        </section>

        <AdminUsers v-if="section === 'users'" />
      </div>
    </div>

    <RegulationDialog v-model:open="regulationOpen" :regulation="editedRegulation" />
    <SeasonDialog v-model:open="seasonOpen" :season="editedSeason" />
  </div>
</template>
