<script setup lang="ts">
// The Dashboard's numbers while they load for the first time: the six tiles and the two section
// cards, each the size of the content that replaces it. A reload with the old numbers on screen
// shows them dimmed instead (the page keeps its previous data), never this.
</script>

<template>
  <div class="flex flex-col gap-6" data-testid="dashboard-skeleton">
    <p role="status" class="sr-only">Loading the dashboard</p>

    <div
      class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
      aria-hidden="true"
      data-testid="dashboard-skeleton-tiles"
    >
      <div v-for="n in 6" :key="n" class="data-box p-3">
        <Skeleton class="my-0.5 h-4 w-16" />
        <Skeleton class="my-1.5 h-8 w-14" />
        <Skeleton class="my-0.5 h-3 w-20" />
      </div>
    </div>

    <div class="grid items-start gap-6 lg:grid-cols-2" aria-hidden="true">
      <div
        v-for="rows in [4, 3]"
        :key="rows"
        class="data-box flex flex-col gap-4 overflow-hidden px-4 pb-4"
      >
        <div class="data-band -mx-4 px-4 py-2">
          <Skeleton class="bg-foreground/30 my-1 h-5 w-32" />
        </div>
        <div v-for="row in rows" :key="row" class="flex flex-col gap-1.5">
          <div class="flex h-5 items-center justify-between gap-3">
            <Skeleton class="h-3.5 w-24" />
            <Skeleton class="h-3.5 w-28" />
          </div>
          <Skeleton class="h-3 w-full" />
        </div>
      </div>
    </div>
  </div>
</template>
