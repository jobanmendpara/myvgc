<script setup lang="ts">
// A Team's page while it loads for the first time: the name with its Regulation and legality
// badges, the row of actions, then the six Pokémon build cards in their grid, each the size of the
// content that replaces it.
</script>

<template>
  <div class="flex flex-col gap-6" data-testid="team-skeleton">
    <p role="status" class="sr-only">Loading this Team</p>

    <div class="flex flex-col gap-3" aria-hidden="true">
      <div class="flex flex-wrap items-center gap-2">
        <Skeleton class="my-1 h-6 w-48" />
        <Skeleton class="h-5 w-14" />
        <Skeleton class="h-5 w-16" />
      </div>
      <div class="flex flex-wrap gap-2">
        <Skeleton class="h-9 w-24" />
        <Skeleton class="h-9 w-14" />
        <Skeleton class="h-9 w-28" />
        <Skeleton class="h-9 w-20" />
      </div>
    </div>

    <div class="build-card-grid" aria-hidden="true">
      <div v-for="n in 6" :key="n" class="flex flex-col gap-3 rounded-lg border p-4">
        <div
          class="bg-secondary -mx-4 -mt-4 flex items-center gap-3 rounded-t-[2px] border-b px-4 py-2.5"
        >
          <Skeleton class="bg-foreground/30 size-8" />
          <div class="flex flex-col gap-0.5">
            <Skeleton class="bg-foreground/30 my-1 h-4 w-28" />
            <Skeleton class="bg-foreground/30 my-0.5 h-4 w-24" />
          </div>
        </div>
        <div class="flex flex-col gap-1">
          <div v-for="row in 2" :key="row" class="flex justify-between gap-3">
            <Skeleton class="my-0.5 h-4 w-16" />
            <Skeleton class="my-0.5 h-4 w-24" />
          </div>
        </div>
        <div class="grid grid-cols-6 gap-1">
          <Skeleton v-for="stat in 6" :key="stat" class="h-10" />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <Skeleton v-for="move in 4" :key="move" class="h-8" />
        </div>
      </div>
    </div>
  </div>
</template>
