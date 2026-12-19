<script setup lang="ts">
// The Tournament form while what it starts from loads for the first time: its fields in their
// rows and the buttons, each the size of the field that replaces it.
defineProps<{
  /** What is loading, for screen readers, such as `Loading this Tournament`. */
  status: string
}>()

// The form's rows as TournamentForm lays them out: how many fields each holds, its grid, and
// whether its field is a choice of buttons rather than a box.
const ROWS: { fields: number; grid?: string; choice?: boolean }[] = [
  { fields: 1 },
  { fields: 2, grid: 'gap-5 sm:grid-cols-2' },
  { fields: 2, grid: 'gap-5 sm:grid-cols-2' },
  { fields: 1, choice: true },
  { fields: 1, choice: true },
  { fields: 1 },
  { fields: 1 },
  { fields: 2, grid: 'grid-cols-[1fr_6rem] gap-3' },
  { fields: 2, grid: 'grid-cols-2 gap-3' },
  { fields: 2, grid: 'grid-cols-2 gap-3' },
  { fields: 1 },
]
</script>

<template>
  <div class="flex flex-col gap-5" data-testid="tournament-form-skeleton">
    <p role="status" class="sr-only">{{ status }}</p>

    <div
      v-for="(row, index) in ROWS"
      :key="index"
      class="grid"
      :class="row.grid"
      aria-hidden="true"
    >
      <div v-for="field in row.fields" :key="field" class="flex flex-col gap-2">
        <Skeleton class="h-3.5 w-24" :class="{ 'mb-2': row.choice }" />
        <div v-if="row.choice" class="flex gap-2">
          <Skeleton class="h-11 w-24" />
          <Skeleton class="h-11 w-24" />
        </div>
        <Skeleton v-else class="h-9 w-full" />
      </div>
    </div>

    <div class="flex flex-col gap-2" aria-hidden="true">
      <Skeleton class="h-3.5 w-16" />
      <Skeleton class="h-24 w-full" />
    </div>

    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end" aria-hidden="true">
      <Skeleton class="h-10 w-full sm:w-24" />
      <Skeleton class="h-10 w-full sm:w-36" />
    </div>
  </div>
</template>
