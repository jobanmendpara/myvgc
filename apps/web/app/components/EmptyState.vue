<script setup lang="ts">
// Nothing to show yet, or nothing saved on this device: the title on a shaded band, then what
// will show and, in the slot, what to do about it (Ruled, MYVGC-950).
defineProps<{ title: string; description?: string }>()
</script>

<template>
  <Card class="border-foreground gap-0 overflow-hidden border-[1.5px] py-0">
    <CardHeader class="bg-secondary border-b px-4 py-3">
      <CardTitle class="text-xl">{{ title }}</CardTitle>
    </CardHeader>
    <div class="flex flex-col items-start gap-4 p-4">
      <CardDescription v-if="description">{{ description }}</CardDescription>
      <slot />
    </div>
  </Card>
</template>
