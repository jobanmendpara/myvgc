<script setup lang="ts">
// The Statistics while they load for the first time: the tables in their two columns, each a
// title, its coverage line, the column headings and a few rows, the size of the content that
// replaces it. A reload with Statistics on screen keeps them, dimmed, instead.
</script>

<template>
  <div class="grid items-start gap-8 lg:grid-cols-2" data-testid="statistics-skeleton">
    <p role="status" class="sr-only">Loading your Statistics</p>

    <div v-for="table in 4" :key="table" class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="my-1 h-5 w-40" />
      <Skeleton class="my-0.5 h-3 w-56" />
      <div class="data-box overflow-hidden">
        <div class="data-band flex h-10 items-center justify-between gap-3 px-2.5">
          <Skeleton class="bg-foreground/30 h-3 w-24" />
          <div class="flex gap-6">
            <Skeleton class="bg-foreground/30 h-3 w-10" />
            <Skeleton class="bg-foreground/30 h-3 w-12" />
            <Skeleton class="bg-foreground/30 h-3 w-10" />
          </div>
        </div>
        <div class="flex flex-col divide-y">
          <div
            v-for="row in 5"
            :key="row"
            class="flex items-center justify-between gap-3 px-2.5 py-2"
          >
            <div class="flex items-center gap-2">
              <Skeleton class="size-6" />
              <Skeleton class="h-4 w-28" />
            </div>
            <div class="flex gap-6">
              <Skeleton class="h-4 w-10" />
              <Skeleton class="h-4 w-12" />
              <Skeleton class="h-4 w-10" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
