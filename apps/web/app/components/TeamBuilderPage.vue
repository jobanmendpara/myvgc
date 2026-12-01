<script setup lang="ts">
// The page around a Team builder (DEV-357): kept to max-w-3xl, and the whole width while a Pokémon
// build is open in columns (DEV-302). Every page that holds a TeamBuilder wraps itself in this.
const wholeWidth = useWholeWidth()
</script>

<template>
  <div class="mx-auto flex w-full flex-col gap-6" :class="wholeWidth ? 'max-w-none' : 'max-w-3xl'">
    <slot />
  </div>
</template>
