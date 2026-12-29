<script setup lang="ts">
import { MAX_TEAM_SIZE, speciesNameOf } from '@myvgc/core/schema'
import type { BuildDraft } from '@/lib/team-form'

/**
 * The Team's slots beside an open build editor, in place of the Team form (DEV-304): the Slot
 * rail, a narrow column down the side with the Team's name, or the Slot strip, large tiles across
 * the top. The edited slot is highlighted; picking another moves the editor to it.
 */
const props = defineProps<{
  layout: 'rail' | 'strip'
  builds: BuildDraft[]
  /** The index of the build open in the editor. */
  editing: number
  teamName: string
}>()
const emit = defineEmits<{
  edit: [index: number]
  add: []
  back: []
  remove: [index: number]
  reorder: [from: number, to: number]
}>()

const names = useChampionsNames()
const nameOf = (build: BuildDraft, index: number) =>
  build.species ? speciesNameOf(names.data.value, build.species) : `Pokémon ${index + 1}`
const rail = computed(() => props.layout === 'rail')
const surface = computed(() => (rail.value ? 'slot-rail' : 'slot-strip'))
const TILE =
  'bg-card hover:bg-muted focus-visible:outline-ring flex min-w-0 items-center gap-2 rounded-lg border-[1.5px] p-2 text-sm focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-solid'
</script>

<template>
  <nav
    aria-label="Pokémon"
    class="flex gap-2"
    :class="rail ? 'flex-col' : 'flex-row flex-wrap items-stretch'"
    :data-testid="rail ? 'slot-rail' : 'slot-strip'"
  >
    <p v-if="rail" class="truncate text-sm font-medium" data-testid="slot-rail-team-name">
      {{ props.teamName || 'This Team' }}
    </p>
    <div v-for="(build, index) in props.builds" :key="build.key" class="relative flex">
      <button
        type="button"
        :aria-current="index === props.editing ? 'true' : undefined"
        :class="[
          TILE,
          rail ? 'flex-1 pr-10 text-left' : 'w-32 flex-col justify-center text-center',
          index === props.editing
            ? [
                'border-foreground bg-secondary',
                rail
                  ? 'shadow-[inset_4px_0_0_var(--primary)]'
                  : 'shadow-[inset_0_-4px_0_var(--primary)]',
              ]
            : '',
        ]"
        @click="emit('edit', index)"
      >
        <Sprite v-if="build.species" :species="build.species" :surface="surface" />
        <span
          v-else
          aria-hidden="true"
          class="border-muted-foreground/30 inline-block shrink-0 rounded-full border border-dashed"
          :class="rail ? 'size-8' : 'size-12'"
        />
        <span class="nav-label w-full min-w-0 truncate text-base font-bold">{{
          nameOf(build, index)
        }}</span>
      </button>
      <div class="absolute right-1" :class="rail ? 'top-1/2 -translate-y-1/2' : 'top-1'">
        <SlotMenu
          :index="index"
          :count="props.builds.length"
          :across="!rail"
          @reorder="(to: number) => emit('reorder', index, to)"
          @remove="emit('remove', index)"
        />
      </div>
    </div>
    <button
      v-if="props.builds.length < MAX_TEAM_SIZE"
      type="button"
      :class="[
        TILE,
        'text-muted-foreground justify-center border-dashed',
        rail ? '' : 'w-32 flex-col',
      ]"
      @click="emit('add')"
    >
      + Add
    </button>
    <Button
      type="button"
      variant="outline"
      size="sm"
      :class="rail ? 'mt-2' : 'ml-auto self-center'"
      @click="emit('back')"
    >
      ← Back to the Team
    </Button>
  </nav>
</template>
