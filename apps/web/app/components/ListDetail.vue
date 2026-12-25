<script setup lang="ts">
// The list and detail layout for an area such as Tournaments. The area's page is a parent
// route: it passes its list as `#list` and its child pages (`<NuxtPage />`) as the default slot.
// Give the parent page `definePageMeta({ listDetail: true })` so the layout fills the height.
//
// On wide screens the list sits in a column and the child page opens beside it, each scrolling
// on its own; at the area's own path the pane shows the placeholder. The list (a ListColumn)
// sets the column's width and scrolls its own rows. On phones the
// list is the area's full page and each child page is a full page of its own.
const props = defineProps<{
  /** The area's path, such as `/tournaments`. */
  base: string
  /**
   * The list's accessible name, such as "Tournaments": the list column's on wide screens, and
   * the region around the list on phones, so one name finds the list at either width.
   */
  label: string
  /** What the empty pane says, such as "Select a Tournament". */
  placeholder: string
}>()
defineSlots<{
  list(props: { wide: boolean }): unknown
  default(): unknown
}>()

const route = useRoute()
const wide = useWideLayout()
const atBase = computed(() => route.path.replace(/\/$/, '') === props.base)
// Set by a page that wants the whole width for a while, such as the Team builder with a Pokémon
// build open in columns: the list column steps aside until it's cleared.
const wholeWidth = provideWholeWidth()

// The window no longer scrolls on wide screens, so start each page at the top of the pane and
// bring the selected row into view, such as a Tournament just created.
const column = useTemplateRef('column')
const pane = useTemplateRef('pane')
watch(
  () => route.path,
  () => {
    pane.value?.scrollTo({ top: 0 })
    column.value?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' })
  },
  { flush: 'post' },
)
</script>

<template>
  <!-- The page in the default slot stays at one place in the tree at both widths, so crossing the
       breakpoint doesn't remount it and throw away what's typed into it (MYVGC-918). On phones the
       wrappers around it take no box. -->
  <div
    :class="
      wide ? ['grid h-full', wholeWidth ? 'grid-cols-1' : 'grid-cols-[auto_1fr]'] : 'contents'
    "
  >
    <aside
      v-if="wide"
      v-show="!wholeWidth"
      ref="column"
      :aria-label="label"
      class="flex min-h-0 flex-col border-r"
    >
      <slot name="list" :wide="true" />
    </aside>
    <section v-else-if="atBase" :aria-label="label">
      <slot name="list" :wide="false" />
    </section>
    <!-- A size container, so what's in the pane can be as tall as it with `cqh` units, such as
         the Team builder's columns. -->
    <div
      v-if="wide || !atBase"
      ref="pane"
      :class="wide ? 'min-h-0 overflow-y-auto p-4 pb-16 [container-type:size]' : 'contents'"
    >
      <div
        v-if="wide && atBase"
        class="text-muted-foreground flex h-full items-center justify-center"
        data-testid="list-detail-placeholder"
      >
        {{ placeholder }}
      </div>
      <slot v-else />
    </div>
  </div>
</template>
