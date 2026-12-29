<script setup lang="ts">
import { type TypeId, typeName } from '@myvgc/core/schema'
import { TYPE_ICON_SIZE, typeIconUrl } from '@/lib/icons'

/**
 * A type's Type icon (ADR 32). Unlike a Sprite it carries information, so it has the type's
 * name as its accessible name and as a tooltip. With no type (not known yet), a faint dashed
 * square of the same size takes its place, so rows stay aligned. If the file fails to load, the
 * gap keeps the type's name for screen readers and as a tooltip.
 */
const props = withDefaults(
  defineProps<{
    /** The type's Showdown ID, such as `fire`; none while it isn't known. */
    type?: TypeId
    /** In CSS px. */
    size?: number
    /**
     * A pill with the icon and the type's name, as the Labelled Type icon style shows a build's
     * types (DEV-226). The name is the text, so the icon in it is decoration.
     */
    labelled?: boolean
    /**
     * Leaves out the browser's tooltip, where a Short card shows the Type matchups instead
     * (DEV-303). The name stays for screen readers.
     */
    noTitle?: boolean
    /** A labelled type with no chip of its own, inside a control that is one, such as a picker. */
    bare?: boolean
  }>(),
  { type: undefined, size: TYPE_ICON_SIZE, labelled: false, noTitle: false, bare: false },
)

const name = computed(() => (props.type ? typeName(props.type) : undefined))
const title = computed(() => (props.noTitle ? undefined : name.value))
const box = computed(() => ({ width: `${props.size}px`, height: `${props.size}px` }))

const failed = ref(false)
watch(
  () => props.type,
  () => (failed.value = false),
)
</script>

<template>
  <span
    v-if="props.type && props.labelled"
    class="font-heading inline-flex shrink-0 items-center gap-1.5 text-[0.85rem] leading-tight font-bold tracking-[0.06em] whitespace-nowrap uppercase"
    :class="{ 'slant mx-0.5 py-0.5 pr-2.5 pl-1.5': !props.bare }"
    data-testid="type-pill"
  >
    <img
      v-if="!failed"
      :src="typeIconUrl(props.type)"
      alt=""
      :width="props.size"
      :height="props.size"
      loading="lazy"
      decoding="async"
      class="shrink-0 rounded-[22%] object-contain"
      :style="box"
      @error="failed = true"
    />
    <span v-else aria-hidden="true" class="inline-block shrink-0" :style="box" />
    {{ name }}
  </span>
  <img
    v-else-if="props.type && !failed"
    :src="typeIconUrl(props.type)"
    :alt="name"
    :title="title"
    :width="props.size"
    :height="props.size"
    loading="lazy"
    decoding="async"
    class="shrink-0 rounded-[22%] object-contain"
    :style="box"
    data-testid="type-icon"
    @error="failed = true"
  />
  <span
    v-else-if="props.type"
    role="img"
    :aria-label="name"
    :title="title"
    class="border-muted-foreground/30 inline-block shrink-0 rounded-[22%] border border-dashed"
    :style="box"
    data-testid="type-icon-gap"
  />
  <span
    v-else
    aria-hidden="true"
    class="border-muted-foreground/30 inline-block shrink-0 rounded-[22%] border border-dashed"
    :style="box"
    data-testid="type-icon-gap"
  />
</template>
