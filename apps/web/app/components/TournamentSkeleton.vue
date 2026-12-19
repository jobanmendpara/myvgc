<script setup lang="ts">
// A Tournament's page while it loads for the first time: the name with its dates, tier, Regulation
// and place, the Rounds with their record and Log Round button, then the four result tiles, each
// the size of the content that replaces it.
</script>

<template>
  <div class="flex flex-col gap-6" data-testid="tournament-skeleton">
    <p role="status" class="sr-only">Loading this Tournament</p>

    <div class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="my-1 h-6 w-56" />
      <Skeleton class="my-0.5 h-4 w-72 max-w-full" />
    </div>

    <div class="flex flex-col gap-3" aria-hidden="true">
      <div class="flex items-center justify-between gap-3">
        <div class="flex flex-col">
          <Skeleton class="my-1 h-4 w-16" />
          <Skeleton class="my-0.5 h-4 w-28" />
        </div>
        <Skeleton class="h-10 w-28" />
      </div>
      <div class="flex flex-col divide-y rounded-lg border">
        <div v-for="n in 3" :key="n" class="flex items-start gap-3 p-3">
          <Skeleton class="my-0.5 h-4 w-16 shrink-0" />
          <div class="flex flex-1 flex-col gap-1">
            <Skeleton class="my-0.5 h-4 w-32" />
            <Skeleton class="my-0.5 h-3 w-40" />
          </div>
          <Skeleton class="my-0.5 h-4 w-8" />
        </div>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-hidden="true">
      <div v-for="n in 4" :key="n" class="rounded-lg border p-3">
        <Skeleton class="my-0.5 h-3 w-20" />
        <Skeleton class="my-1 h-4 w-12" />
      </div>
    </div>
  </div>
</template>
