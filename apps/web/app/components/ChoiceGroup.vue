<script setup lang="ts" generic="T extends string | number | boolean">
import { SHAPES, SLANT_CHOICE, type Shape } from '@/lib/controls'
// A row of large tap targets for picking one of a few options, such as best of 1 or 3.
// It is a radio group underneath, so keyboards and screen readers work as usual.
const props = defineProps<{
  options: readonly { value: T; label: string }[]
  label: string
  name: string
  shape?: Shape
}>()
const model = defineModel<T | undefined>()
</script>

<template>
  <fieldset class="flex flex-col gap-2">
    <legend class="mb-2 text-sm leading-none font-semibold select-none">{{ props.label }}</legend>
    <div class="flex flex-wrap gap-2.5 px-1">
      <label
        v-for="option in props.options"
        :key="String(option.value)"
        :class="[
          SLANT_CHOICE,
          'min-h-11 min-w-16 flex-1 px-3 text-[1.05rem] sm:flex-none',
          SHAPES[props.shape ?? 'slanted'],
        ]"
      >
        <input
          v-model="model"
          type="radio"
          class="sr-only"
          :name="props.name"
          :value="option.value"
        />
        {{ option.label }}
      </label>
    </div>
  </fieldset>
</template>
