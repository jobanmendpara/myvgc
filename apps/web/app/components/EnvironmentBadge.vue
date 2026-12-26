<script setup lang="ts">
// The Environment's name beside "MyVGC" in the header, so a tester knows they aren't on the live
// app (ADR 50). Nothing shows on an install without one.
const { data: health } = useHealth()
</script>

<template>
  <Badge v-if="health?.environment" class="max-w-32" data-testid="environment">
    <span class="sr-only">Environment: </span>
    <span class="truncate">{{ health.environment }}</span>
  </Badge>
</template>
