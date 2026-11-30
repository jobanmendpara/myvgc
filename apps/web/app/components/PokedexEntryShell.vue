<script setup lang="ts">
/**
 * What a move's, item's or ability's Pokédex entry shows around its content: "Loading…" or an
 * error until the names list is on the device, then "no such entry" for an unknown ID, then the
 * entry as an article (the default slot). Inside it, the `details` slot shows once the
 * Pokédex's details have arrived, and until then says they are on their way, or that they need a
 * signal (ADR 17).
 */
defineProps<{
  /** The entry's display name, once the names list has it; none for an unknown ID. */
  name: string | undefined
  /** What the entry is, for "The Pokédex has no move called …", such as "move". */
  noun: string
  /** The ID asked for, such as `fakeout`. */
  entryId: string
  /** Whether the Pokédex's details for this entry have arrived. */
  hasDetails: boolean
  testid: string
}>()
defineSlots<{
  default(): unknown
  details(): unknown
}>()

const names = useChampionsNames()
const pokedex = useChampionsPokedex()
</script>

<template>
  <p v-if="!names.data.value && names.isPending.value" class="text-muted-foreground">Loading…</p>
  <Alert v-else-if="!names.data.value" variant="destructive" role="alert">
    <AlertDescription
      >Couldn't load the Pokédex. Check your connection and try again.</AlertDescription
    >
  </Alert>
  <p v-else-if="!name" class="text-muted-foreground" data-testid="pokedex-not-found">
    The Pokédex has no {{ noun }} called “{{ entryId }}”.
  </p>
  <article v-else class="flex max-w-2xl flex-col gap-6" :aria-label="name" :data-testid="testid">
    <slot />
    <slot v-if="hasDetails" name="details" />
    <p v-else-if="pokedex.isError.value" class="text-muted-foreground text-sm">
      The rest of the entry loads once this device has had a signal.
    </p>
    <p v-else class="text-muted-foreground text-sm">Loading the rest of the entry…</p>
  </article>
</template>
