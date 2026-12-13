<script setup lang="ts" generic="Key extends string">
// The side menu of the Admin and Settings pages: one link per section, `?section=<key>` in the
// address, with the picked one marked as the current page. A side menu from `md` up; on a phone
// the same links become a row along the top, like the app's own navigation, so the content keeps
// the full width. A label wraps onto a second line when the row is too narrow for them all. The
// default slot sits at the foot of the menu, for a caption that belongs with it.
defineProps<{
  /** The menu's accessible name, such as "Admin sections". */
  label: string
  sections: readonly { key: Key; label: string }[]
  /** The key of the section being shown. */
  picked: Key
}>()

const route = useRoute()
// Switching sections replaces the history entry, and drops any hash: the link opens the section
// itself, not the one the hash named.
const sectionTo = (key: Key) => ({ query: { ...route.query, section: key } })
</script>

<template>
  <nav :aria-label="label" class="shrink-0 md:sticky md:top-4 md:w-48">
    <ul class="flex border-b md:flex-col md:gap-1 md:border-b-0">
      <li v-for="item in sections" :key="item.key" class="flex-1 md:flex-none">
        <NuxtLink
          :to="sectionTo(item.key)"
          replace
          :aria-current="picked === item.key ? 'page' : undefined"
          class="text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground focus-visible:ring-ring/50 md:aria-[current=page]:bg-muted flex min-h-11 items-center justify-center border-b-2 border-transparent h-full px-3 text-center text-sm font-medium outline-none focus-visible:ring-3 md:min-h-9 md:justify-start md:rounded-md md:border-b-0 md:text-left md:whitespace-nowrap"
        >
          {{ item.label }}
        </NuxtLink>
      </li>
    </ul>
    <slot />
  </nav>
</template>
