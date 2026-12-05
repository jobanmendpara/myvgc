<script setup lang="ts">
import type { Rate } from '@myvgc/core/schema'
import { formatRecord } from '@myvgc/core/schema'

// One line of a scoreboard: a win rate as a bar against a tick at 50%, so above or below even is
// clear at a glance, with the rate and record printed beside it so nothing depends on the bar.
// `detail` is a quieter second line under the label, such as a Team's number of Tournaments.
const props = defineProps<{ label: string; rate: Rate; detail?: string }>()
const played = computed(() => props.rate.wins + props.rate.losses + props.rate.ties)
const percent = computed(() =>
  props.rate.winRate === null ? null : Math.round(props.rate.winRate * 100),
)
</script>

<template>
  <div
    class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,10rem)_minmax(4rem,1fr)_3.25rem_4.5rem]"
  >
    <div class="min-w-0 text-sm">
      <span class="block truncate font-medium">{{ props.label }}</span>
      <span v-if="props.detail" class="text-muted-foreground block truncate text-xs">{{
        props.detail
      }}</span>
    </div>
    <div class="order-last col-span-2 sm:order-none sm:col-span-1">
      <div
        class="bg-muted relative h-2.5 rounded-sm"
        role="meter"
        :aria-label="`${props.label} win rate`"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="percent ?? undefined"
        :aria-valuetext="
          percent === null
            ? 'No Rounds'
            : `${percent}%, ${formatRecord(props.rate)} in ${played} Rounds`
        "
      >
        <div class="bg-primary h-full rounded-sm" :style="{ width: `${percent ?? 0}%` }" />
        <!-- Even: half the Rounds won. -->
        <div class="bg-foreground/60 absolute -top-1 -bottom-1 left-1/2 w-px" aria-hidden="true" />
      </div>
    </div>
    <div class="flex items-baseline justify-end gap-x-3 text-right tabular-nums sm:contents">
      <span class="text-base font-bold sm:text-right">{{
        percent === null ? '—' : `${percent}%`
      }}</span>
      <span class="text-muted-foreground text-xs sm:text-right">{{
        formatRecord(props.rate)
      }}</span>
    </div>
  </div>
</template>
