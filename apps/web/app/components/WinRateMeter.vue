<script setup lang="ts">
import type { Rate } from '@myvgc/core/schema'
import { formatRecord } from '@myvgc/core/schema'
import { isSmallSample } from '@/lib/format'

// A win rate as a meter: a square outlined bar filled with the foreground colour, with the
// rate and record printed beside it so nothing depends on reading the bar.
const props = defineProps<{ label: string; rate: Rate }>()
const played = computed(() => props.rate.wins + props.rate.losses + props.rate.ties)
const few = computed(() => isSmallSample(played.value))
const percent = computed(() =>
  props.rate.winRate === null ? null : Math.round(props.rate.winRate * 100),
)
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex items-baseline justify-between gap-3 text-sm">
      <span class="min-w-0 line-clamp-2">{{ props.label }}</span>
      <span class="shrink-0 tabular-nums">
        <span class="figure text-xl">{{ percent === null ? '—' : `${percent}%` }}</span>
        <span class="text-muted-foreground">
          · {{ formatRecord(props.rate) }}<template v-if="few"> · early read</template>
        </span>
      </span>
    </div>
    <div
      class="border-foreground h-3 overflow-hidden border-[1.5px]"
      role="meter"
      :aria-label="`${props.label} win rate`"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="percent ?? undefined"
      :aria-valuetext="
        percent === null
          ? 'No Rounds'
          : `${percent}%, ${formatRecord(props.rate)} in ${played} Rounds${few ? ', a small sample' : ''}`
      "
    >
      <div class="bg-foreground h-full" :style="{ width: `${percent ?? 0}%` }" />
    </div>
  </div>
</template>
