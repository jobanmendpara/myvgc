<script setup lang="ts">
import { gameDataViewSchema } from '@myvgc/core/schema'
import { useQuery } from '@tanstack/vue-query'
import { ExternalLinkIcon } from '@lucide/vue'
import {
  ADMIN_GAME_DATA_KEY,
  correctionGroups,
  gameDataRows,
  versionLabel,
} from '@/lib/admin-game-data'

// The Game data section of the Admin page, for every Admin: the MyVGC version, the Data version,
// which Showdown commit each calendar Regulation's rules come from, and the Balance corrections in
// force. Read only: nothing here changes anything. Online only, like the rest of the page; the
// view is never saved on the device.
const view = useQuery({
  queryKey: [ADMIN_GAME_DATA_KEY],
  queryFn: async () => gameDataViewSchema.parse(await $fetch('/api/admin/game-data')),
  staleTime: 0,
  gcTime: 0,
})
const data = computed(() => view.data.value)
const rows = computed(() => (data.value ? gameDataRows(data.value) : undefined))
const groups = computed(() => (data.value ? correctionGroups(data.value.balanceCorrections) : []))

const LINK =
  'focus-visible:ring-ring/50 -my-2 inline-flex items-center gap-1 rounded-sm py-2 font-mono underline underline-offset-4 outline-none focus-visible:ring-3'
</script>

<template>
  <section aria-labelledby="game-data-heading" class="flex flex-col gap-6">
    <div class="flex flex-col gap-1">
      <h2 id="game-data-heading" class="text-lg font-semibold">Game data</h2>
      <p class="text-muted-foreground text-sm">
        The data each Regulation's rules come from. Read only.
      </p>
    </div>

    <Alert v-if="view.isError.value && !data" variant="destructive" role="alert">
      <AlertDescription
        >Couldn't load the Game data. Check your connection and try again.</AlertDescription
      >
    </Alert>
    <p v-else-if="!data" class="text-muted-foreground text-sm" role="status">Loading Game data…</p>

    <template v-if="data && rows">
      <dl
        class="bg-muted/40 grid gap-x-6 gap-y-3 rounded-md border px-4 py-3 text-sm sm:grid-cols-2"
      >
        <div>
          <dt class="text-muted-foreground text-xs">MyVGC version</dt>
          <dd :class="data.myvgcVersion ? 'tabular-nums' : 'text-muted-foreground'">
            {{ versionLabel(data.myvgcVersion) }}
          </dd>
        </div>
        <div>
          <dt class="text-muted-foreground text-xs">Data version</dt>
          <dd class="font-mono break-all">{{ data.dataVersion }}</dd>
        </div>
      </dl>

      <div class="flex flex-col gap-2">
        <h3 id="data-source-heading" class="text-base font-semibold">Data source</h3>
        <div class="data-box overflow-x-auto">
          <table class="data-table text-left text-sm" aria-labelledby="data-source-heading">
            <thead class="text-muted-foreground text-xs">
              <tr>
                <th scope="col" class="py-2 pr-3 font-medium">Regulation</th>
                <th scope="col" class="py-2 pr-3 font-medium">Commit</th>
                <th scope="col" class="py-2 font-medium">Date</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              <tr v-for="row in rows.regulations" :key="row.regulation">
                <th scope="row" class="py-3 pr-3 align-top font-medium">
                  {{ row.regulation }}
                  <Badge v-if="row.frozen" variant="secondary" class="-my-1 ml-1 align-middle"
                    >Frozen</Badge
                  >
                </th>
                <template v-if="row.commit">
                  <td class="py-3 pr-3 align-top">
                    <a
                      :href="row.commit.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      :class="LINK"
                    >
                      {{ row.commit.shortSha }}
                      <ExternalLinkIcon class="size-3.5" aria-hidden="true" />
                      <span class="sr-only">on GitHub (opens in a new tab)</span>
                    </a>
                  </td>
                  <td class="text-muted-foreground py-3 align-top whitespace-nowrap tabular-nums">
                    {{ row.commit.dateLabel }}
                  </td>
                </template>
                <td v-else colspan="2" class="text-muted-foreground py-3 align-top">
                  No rules in MyVGC
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="rows.otherCommits.length" class="flex flex-col gap-1 pt-2">
          <h4 id="other-commits-heading" class="text-muted-foreground text-xs font-medium">
            Other commits in the Data version
          </h4>
          <ul class="divide-y border-y" aria-labelledby="other-commits-heading">
            <li
              v-for="commit in rows.otherCommits"
              :key="commit.sha"
              class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
            >
              <a :href="commit.url" target="_blank" rel="noopener noreferrer" :class="LINK">
                {{ commit.shortSha }}
                <ExternalLinkIcon class="size-3.5" aria-hidden="true" />
                <span class="sr-only">on GitHub (opens in a new tab)</span>
              </a>
              <span class="text-muted-foreground tabular-nums whitespace-nowrap">{{
                commit.dateLabel
              }}</span>
            </li>
          </ul>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <h3 class="text-base font-semibold">Balance corrections</h3>
        <p v-if="!groups.length" class="text-muted-foreground text-sm">None</p>
        <div v-for="group in groups" :key="group.kind" class="flex flex-col gap-1">
          <h4
            :id="`corrections-${group.kind}-heading`"
            class="text-muted-foreground text-xs font-medium"
          >
            {{ group.title }}
          </h4>
          <ul class="divide-y border-y" :aria-labelledby="`corrections-${group.kind}-heading`">
            <li
              v-for="item in group.items"
              :key="item.key"
              class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
            >
              <span class="min-w-0">
                <span class="font-medium break-words">{{ item.name }}</span>
                <span class="text-muted-foreground"> · {{ item.field }}</span>
              </span>
              <span class="font-mono tabular-nums">
                <span class="text-muted-foreground line-through">{{ item.from }}</span>
                <span class="sr-only"> changed to </span>
                <span aria-hidden="true"> → </span>
                <span class="font-semibold">{{ item.to }}</span>
              </span>
            </li>
          </ul>
        </div>
      </div>
    </template>
  </section>
</template>
