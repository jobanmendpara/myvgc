<script setup lang="ts">
// The Round form while its Tournament loads for the first time: the Phase, the Round number, Bye,
// the Opponent, the Games, the notes and the buttons, each the size of the field that replaces it.
defineProps<{
  /** What is loading, for screen readers, such as `Loading this Round`. */
  status: string
}>()
</script>

<template>
  <div class="flex flex-col gap-5" data-testid="round-form-skeleton">
    <p role="status" class="sr-only">{{ status }}</p>

    <div class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="mb-2 h-3.5 w-12" />
      <div class="flex gap-2">
        <Skeleton class="h-11 w-24" />
        <Skeleton class="h-11 w-24" />
      </div>
    </div>

    <div class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="h-3.5 w-12" />
      <Skeleton class="h-9 w-24" />
    </div>

    <div class="flex min-h-9 items-center gap-2" aria-hidden="true">
      <Skeleton class="size-5" />
      <Skeleton class="h-3.5 w-56" />
    </div>

    <div class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="h-3.5 w-20" />
      <Skeleton class="h-11 w-full" />
    </div>

    <div v-for="group in 2" :key="group" class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="mb-2 h-3.5 w-16" />
      <div class="flex gap-2">
        <Skeleton v-for="option in 3" :key="option" class="h-11 w-20" />
      </div>
    </div>

    <div class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="h-3.5 w-16" />
      <Skeleton class="h-24 w-full" />
    </div>

    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end" aria-hidden="true">
      <Skeleton class="h-10 w-full sm:w-24" />
      <Skeleton class="h-10 w-full sm:w-32" />
    </div>
  </div>
</template>
