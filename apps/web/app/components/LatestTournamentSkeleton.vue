<script setup lang="ts">
// Holds the place of the Latest Tournament card while the Dashboard loads, so the filters and
// numbers below don't move down when it arrives. Decorative: the Dashboard skeleton speaks.
</script>

<template>
  <div class="flex flex-col gap-2 rounded-lg border p-4" aria-hidden="true">
    <div class="flex h-4 items-center justify-between gap-3">
      <Skeleton class="h-3 w-28" />
      <Skeleton class="h-3 w-24" />
    </div>
    <Skeleton class="my-1 h-5 w-48 max-w-full" />
    <Skeleton class="my-1 h-6 w-20" />
    <Skeleton class="my-[3px] h-3.5 w-64 max-w-full" />
  </div>
</template>
