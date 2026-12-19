<script setup lang="ts">
// The Team builder while the Team it edits loads for the first time: the name, Regulation and
// Replica Team ID fields, the six Pokémon slots and the buttons, each the size of the content that
// replaces it.
</script>

<template>
  <div class="flex flex-col gap-5" data-testid="team-editor-skeleton">
    <p role="status" class="sr-only">Loading this Team</p>

    <div v-for="field in 3" :key="field" class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="h-3.5 w-28" />
      <Skeleton class="h-9 w-full" />
    </div>

    <div class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="h-3.5 w-16" />
      <div v-for="n in 6" :key="n" class="flex items-center gap-1 rounded-lg border p-2">
        <div class="flex min-h-11 flex-1 flex-col justify-center gap-1 px-2">
          <Skeleton class="my-0.5 h-4 w-32" />
          <Skeleton class="my-0.5 h-3 w-48" />
        </div>
      </div>
    </div>

    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end" aria-hidden="true">
      <Skeleton class="h-10 w-full sm:w-24" />
      <Skeleton class="h-10 w-full sm:w-32" />
    </div>
  </div>
</template>
