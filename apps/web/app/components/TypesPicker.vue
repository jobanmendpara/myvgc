<script setup lang="ts">
import { togglePickedType, type TypeId, TYPES } from '@myvgc/core/schema'
import { focus } from '@/lib/list-style-look'

/**
 * The Types page's picker for up to two types: a third replaces the first. Type icons in the
 * Chart layout; pills with each type's name (`labelled`) in List and Calculator.
 */
defineProps<{ labelled?: boolean }>()
const picked = defineModel<TypeId[]>({ required: true })
const labelId = useId()
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-3 text-sm">
      <span :id="labelId" class="text-muted-foreground">Pick one or two types</span>
      <button
        v-if="picked.length"
        type="button"
        class="text-primary rounded-sm text-sm hover:underline"
        :class="focus"
        @click="picked = []"
      >
        Clear
      </button>
    </div>
    <div
      role="group"
      :aria-labelledby="labelId"
      class="flex flex-wrap"
      :class="labelled ? 'gap-1.5' : 'gap-1'"
      data-testid="types-picker"
    >
      <button
        v-for="type in TYPES"
        :key="type.id"
        type="button"
        class="transition-opacity"
        :class="[
          focus,
          labelled ? 'rounded-full' : 'rounded-[26%] p-0.5',
          picked.includes(type.id)
            ? 'ring-primary ring-2'
            : picked.length === 2
              ? 'opacity-40 hover:opacity-100'
              : '',
        ]"
        :aria-pressed="picked.includes(type.id)"
        @click="picked = togglePickedType(picked, type.id)"
      >
        <TypeIcon :type="type.id" :size="labelled ? 22 : 28" :labelled="labelled" />
      </button>
    </div>
  </div>
</template>
