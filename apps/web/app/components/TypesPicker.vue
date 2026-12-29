<script setup lang="ts">
import { toggleTypePlace, type TypeId, type TypePlaces, TYPES } from '@myvgc/core/schema'
import { TYPE_COLOURS } from '@/lib/icons'
import { focus } from '@/lib/list-style-look'

/**
 * The Types page's picker for up to two types: with two picked the others can't be picked until
 * one is deselected. Type icons in the Chart layout; pills with each type's name (`labelled`) in List and Calculator.
 */
defineProps<{ labelled?: boolean }>()
const picked = defineModel<TypePlaces>({ required: true })
const labelId = useId()
const fullId = useId()

const isPicked = (type: TypeId) => picked.value.includes(type)
const full = computed(() => picked.value.every((type) => type !== null))
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-3 text-sm">
      <span :id="labelId" class="text-muted-foreground">Pick one or two types</span>
      <button
        v-if="picked.some((type) => type !== null)"
        type="button"
        class="text-primary rounded-sm text-sm hover:underline"
        :class="focus"
        @click="picked = [null, null]"
      >
        Clear
      </button>
    </div>
    <div
      role="group"
      :aria-labelledby="labelId"
      class="flex flex-wrap"
      :class="labelled ? 'gap-x-2.5 gap-y-2 px-1' : 'gap-x-2 gap-y-1.5 px-1'"
      data-testid="types-picker"
    >
      <button
        v-for="type in TYPES"
        :key="type.id"
        type="button"
        class="slant flex items-center justify-center text-white transition-opacity [text-shadow:0_1px_2px_rgb(0_0_0/0.8),0_0_3px_rgb(0_0_0/0.6)]"
        :style="{ '--slant': TYPE_COLOURS[type.id] }"
        :class="[
          focus,
          labelled ? 'h-9 px-2.5' : 'h-9 px-1.5',
          isPicked(type.id) ? '[--slant-line:3px]' : full ? 'cursor-not-allowed opacity-45' : '',
        ]"
        :aria-pressed="isPicked(type.id)"
        :aria-disabled="full && !isPicked(type.id) ? true : undefined"
        :aria-describedby="full && !isPicked(type.id) ? fullId : undefined"
        @click="picked = toggleTypePlace(picked, type.id)"
      >
        <TypeIcon :type="type.id" :size="labelled ? 22 : 28" :labelled="labelled" bare />
      </button>
    </div>
    <p v-if="full" :id="fullId" role="status" class="text-muted-foreground text-sm">
      Deselect a type to pick another.
    </p>
  </div>
</template>
