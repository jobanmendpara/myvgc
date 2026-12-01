<script setup lang="ts">
import { InfoIcon } from '@lucide/vue'
import type { TypeId } from '@myvgc/core/schema'
import { useMediaQuery } from '@vueuse/core'
import {
  HoverCardContent,
  HoverCardPortal,
  HoverCardRoot,
  HoverCardTrigger,
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
} from 'reka-ui'
import { type DetailKind, NO_HOVER_QUERY } from '@/lib/details'

/**
 * Wraps a move's, item's or ability's name, or a Pokémon's Type icons, with its Short card
 * (DEV-303, decided in DEV-265). With a mouse, hovering for about ½ s or focusing it with the
 * keyboard opens the card. On a screen with no hover, such as a phone's, a small ⓘ after it opens
 * the same card in a popover.
 */
const props = defineProps<{
  kind: DetailKind
  /** The move's, item's or ability's Showdown ID; with none, the name shows without a card. */
  id?: string | null
  /** For Type matchups: the Pokémon's one or two types. */
  types?: readonly TypeId[]
  /** What the ⓘ opens, for screen readers, such as "Fake Out details". */
  label: string
  /** Classes for the element holding what's wrapped, such as a row of Type icons. */
  triggerClass?: string
  /** Leaves out the card's link to the Pokédex entry. */
  noLink?: boolean
  /** Where what's wrapped links to, when it's a link itself, as in the Pokédex. */
  to?: string
  /**
   * On a phone, a tap on what's wrapped opens the card, with no ⓘ: for Type icons over a
   * Sprite's corner, where an ⓘ would crowd the Sprite.
   */
  tapToOpen?: boolean
}>()

// Attributes such as a test ID go on what's wrapped, whichever way it shows.
defineOptions({ inheritAttrs: false })

const NuxtLink = resolveComponent('NuxtLink')
const tag = computed(() => (props.to ? NuxtLink : 'span'))
const noHover = useMediaQuery(NO_HOVER_QUERY)
const hasCard = computed(() => (props.kind === 'types' ? !!props.types?.length : !!props.id))
const cardClass =
  'bg-popover text-popover-foreground z-50 w-64 max-w-[calc(100vw-1.5rem)] rounded-lg border p-3 shadow-lg outline-none'
</script>

<template>
  <component :is="tag" v-if="!hasCard" v-bind="$attrs" :to="to" :class="triggerClass"
    ><slot
  /></component>

  <HoverCardRoot v-else-if="!noHover" :open-delay="450" :close-delay="120">
    <HoverCardTrigger as-child>
      <!-- A link can take focus already; a plain name is made focusable for the keyboard. -->
      <component
        :is="tag"
        v-bind="$attrs"
        :to="to"
        :tabindex="to ? undefined : 0"
        :class="[
          triggerClass,
          !to &&
            'focus-visible:ring-ring/50 cursor-help rounded-sm outline-none hover:underline hover:decoration-dotted focus-visible:ring-3',
        ]"
        ><slot
      /></component>
    </HoverCardTrigger>
    <HoverCardPortal>
      <HoverCardContent
        side="top"
        align="start"
        :side-offset="6"
        :collision-padding="12"
        :class="cardClass"
      >
        <ShortCard :id="id ?? undefined" :kind="kind" :types="types" :no-link="noLink" />
      </HoverCardContent>
    </HoverCardPortal>
  </HoverCardRoot>

  <PopoverRoot v-else-if="tapToOpen">
    <PopoverTrigger v-bind="$attrs" :class="triggerClass" :aria-label="label" @click.stop>
      <slot />
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent side="top" :side-offset="6" :collision-padding="12" :class="cardClass">
        <ShortCard :id="id ?? undefined" :kind="kind" :types="types" :no-link="noLink" />
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>

  <span v-else class="inline-flex max-w-full min-w-0 items-center gap-1">
    <component :is="tag" v-bind="$attrs" :to="to" :class="triggerClass"><slot /></component>
    <PopoverRoot>
      <!-- The padding makes the tap target bigger; the negative margin keeps the row's spacing. -->
      <PopoverTrigger
        class="text-muted-foreground focus-visible:ring-ring/50 -m-1.5 shrink-0 rounded-full p-1.5 outline-none focus-visible:ring-3"
        :aria-label="label"
        data-testid="short-card-info"
        @click.stop
      >
        <InfoIcon class="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverContent side="top" :side-offset="6" :collision-padding="12" :class="cardClass">
          <ShortCard :id="id ?? undefined" :kind="kind" :types="types" :no-link="noLink" />
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </span>
</template>
