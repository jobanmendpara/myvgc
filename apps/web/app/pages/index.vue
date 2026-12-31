<script setup lang="ts">
// The Dashboard is home.
import { dashboardPath } from '@/lib/paths'
definePageMeta({ middleware: () => navigateTo(dashboardPath, { replace: true }) })
</script>

<template>
  <div />
</template>
