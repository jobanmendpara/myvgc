<script setup lang="ts">
// An Opponent's page while it loads for the first time: the header with their name, Aliases and
// head-to-head record, then Notes over time and Tournaments against them, each the size of the
// content that replaces it.
</script>

<template>
  <div class="flex flex-col gap-6" data-testid="opponent-skeleton">
    <p role="status" class="sr-only">Loading this Opponent</p>

    <div class="flex flex-col gap-2" aria-hidden="true">
      <div class="flex items-start justify-between gap-3">
        <Skeleton class="my-1 h-6 w-48" />
        <Skeleton class="h-8 w-14" />
      </div>
      <Skeleton class="my-0.5 h-4 w-56" />
      <Skeleton class="my-0.5 h-4 w-40" />
    </div>

    <div class="flex flex-col gap-3" aria-hidden="true">
      <div class="flex items-center justify-between gap-3">
        <Skeleton class="my-1 h-4 w-32" />
        <Skeleton class="h-8 w-32" />
      </div>
      <div class="flex flex-col divide-y rounded-lg border">
        <div v-for="n in 2" :key="n" class="flex flex-col gap-1 p-3">
          <Skeleton class="my-0.5 h-3 w-24" />
          <Skeleton class="my-0.5 h-4 w-full" />
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-3" aria-hidden="true">
      <Skeleton class="my-1 h-4 w-44" />
      <div v-for="n in 2" :key="n" class="flex flex-col gap-3 rounded-lg border p-3">
        <div class="flex items-start justify-between gap-3">
          <div class="flex flex-col gap-0.5">
            <Skeleton class="my-1 h-4 w-40" />
            <Skeleton class="my-0.5 h-3 w-32" />
          </div>
          <Skeleton class="my-0.5 h-4 w-10" />
        </div>
        <Skeleton class="h-8 w-full" />
        <div class="flex flex-col divide-y border-t">
          <div v-for="row in 2" :key="row" class="flex items-center justify-between gap-3 py-2">
            <Skeleton class="my-0.5 h-4 w-28" />
            <Skeleton class="my-0.5 h-4 w-8" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
