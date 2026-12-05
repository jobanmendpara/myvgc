<script setup lang="ts">
import { formatRecord } from '@myvgc/core/schema'

// A win-loss-tie record as one bar split in proportion: wins in the primary colour, losses in the
// destructive colour, ties muted. The record is always printed beside it (or given as the label),
// so colour is never the only signal.
const props = defineProps<{ wins: number; losses: number; ties: number; label?: string }>()
const played = computed(() => props.wins + props.losses + props.ties)
const share = (n: number) => (played.value ? `${(n / played.value) * 100}%` : '0%')
</script>

<template>
  <div
    class="bg-muted flex h-2 w-full gap-px overflow-hidden rounded-sm"
    role="img"
    :aria-label="`${props.label ?? 'Record'}: ${formatRecord(props)}`"
  >
    <div class="bg-primary h-full" :style="{ width: share(props.wins) }" />
    <div class="bg-destructive/80 h-full" :style="{ width: share(props.losses) }" />
    <div class="bg-muted-foreground/40 h-full" :style="{ width: share(props.ties) }" />
  </div>
</template>
