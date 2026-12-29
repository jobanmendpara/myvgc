<script setup lang="ts">
// A first load waiting for a signal, with nothing saved on this device: said plainly, rather than
// a skeleton that never ends (DESIGN.md, "Loading states"). The description says what will show,
// and when.
defineProps<{ description: string }>()
</script>

<template>
  <EmptyState title="Offline, nothing saved yet" :description="description" />
</template>
