<script setup lang="ts">
import { ChevronRightIcon } from '@lucide/vue'
import { focus } from '@/lib/list-style-look'

/**
 * A Pokédex entry's long list, such as "Moves it can learn", under a heading that opens and
 * closes it. It starts closed, and closes again when the entry changes (`entry`).
 */
const props = defineProps<{
  /** The heading, such as "Moves it can learn". */
  title: string
  count: number
  /** Which entry it belongs to, so opening another entry closes it. */
  entry: string
  /** The heading's level: h2 in a full entry. */
  heading?: 'h2' | 'h3'
}>()

const open = ref(false)
watch(
  () => props.entry,
  () => (open.value = false),
)
const id = useId()
</script>

<template>
  <section class="flex flex-col gap-2">
    <component :is="heading ?? 'h2'">
      <button
        type="button"
        class="text-muted-foreground hover:text-foreground flex items-center gap-1 rounded-sm text-left text-xs font-semibold tracking-wide uppercase"
        :class="focus"
        :aria-expanded="open"
        :aria-controls="id"
        @click="open = !open"
      >
        <ChevronRightIcon
          aria-hidden="true"
          class="size-4 transition-transform"
          :class="{ 'rotate-90': open }"
        />
        {{ title }} <span class="font-normal tabular-nums">({{ count }})</span>
      </button>
    </component>
    <!-- Drawn only when open: a learnset is a hundred links or more. -->
    <div :id="id">
      <slot v-if="open" />
    </div>
  </section>
</template>
