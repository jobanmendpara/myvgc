<script setup lang="ts">
import { releaseVersionCaption } from '@/lib/release-version'

// The Release version as a muted caption, "MyVGC 0.3.8" or "Unreleased build" (ADR 43). Shown at
// the foot of Settings' section menu: below the menu and sticky with it from `md` up, so it stays
// in view in every section; on a phone right-aligned under the tab row. Nothing shows until the
// version is known, so offline there is no empty line. An Environment's name follows the version.
const { data: health } = useHealth()
const caption = computed(() =>
  releaseVersionCaption(health.value?.version, health.value?.environment),
)
</script>

<template>
  <p
    v-if="caption"
    class="text-muted-foreground mt-2 text-right text-xs tabular-nums md:mt-6 md:px-3 md:text-left"
    data-testid="release-version"
  >
    {{ caption }}
  </p>
</template>
