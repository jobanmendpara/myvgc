<script setup lang="ts">
// Something is being waited for, such as a Teamsheet being read: three small squares that pulse
// in turn, in the text's colour. Decorative, so words beside it say what is happening. They hold
// still under reduced motion.
const DELAYS = ['', '[animation-delay:.15s]', '[animation-delay:.3s]']
</script>

<template>
  <span class="inline-flex shrink-0 items-center gap-[3px]" aria-hidden="true">
    <span
      v-for="delay in DELAYS"
      :key="delay"
      class="animate-waiting size-1.5 bg-current motion-reduce:animate-none"
      :class="delay"
    />
  </span>
</template>
