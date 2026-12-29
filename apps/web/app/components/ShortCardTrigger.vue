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
import { pokedexAbilityPath, pokedexItemPath, pokedexMovePath } from '@/lib/paths'

/**
 * Wraps a move's, item's or ability's name, or a Pokémon's Type icons, with its details, in the
 * page's Details style (DEV-303, DEV-306, decided in DEV-265).
 *
 * - Short card: with a mouse, hovering for about ½ s or focusing it with the keyboard opens the
 *   Short card. On a screen with no hover, such as a phone's, a tap on the name, underlined like a
 *   link, opens the same card in a popover (DEV-427).
 * - Full card: hovering opens a Full card, and a name links to its Pokédex entry, with a dotted
 *   underline. On a phone a tap on the name opens the Full card in a bottom sheet, with
 *   "Pokédex entry →".
 * - Inline: hovering opens the Short card. On a phone, inside a Pokémon build card, the name is
 *   plain: the card's own Details button shows the details. Elsewhere, a tap on the name opens the
 *   Short card.
 *
 * On a phone a small ⓘ after it opens the card instead when a tap can't: Type icons have no name
 * to underline, and a name that links somewhere, as in the Pokédex, follows its link.
 */
const props = defineProps<{
  kind: DetailKind
  /** The move's, item's or ability's Showdown ID; with none, the name shows without a card. */
  id?: string | null
  /** For Type matchups: the Pokémon's one or two types. */
  types?: readonly TypeId[]
  /**
   * What a tap on a phone opens, for screen readers, such as "Fake Out details": the name's or the
   * ⓘ's accessible name there.
   */
  label: string
  /** Classes for the element holding what's wrapped, such as a row of Type icons. */
  triggerClass?: string
  /** Leaves out the link to the Pokédex entry, in the card and on the name. */
  noLink?: boolean
  /** Where what's wrapped links to, when it's a link itself, as in the Pokédex. */
  to?: string
  /**
   * On a phone, a tap on Type icons opens the card, with no ⓘ: for Type icons over a Sprite's
   * corner, where an ⓘ would crowd the Sprite. A name always opens it on a tap.
   */
  tapToOpen?: boolean
  /** Inside a Pokémon build card, whose Details button shows the details in the Inline style. */
  inBuildCard?: boolean
}>()

// Attributes such as a test ID go on what's wrapped, whichever way it shows.
defineOptions({ inheritAttrs: false })

const NuxtLink = resolveComponent('NuxtLink')
const noHover = useMediaQuery(NO_HOVER_QUERY)
const { detailsStyle } = useBuildCardDisplay()
const full = computed(() => detailsStyle.value === 'full-card')
const hasCard = computed(() => (props.kind === 'types' ? !!props.types?.length : !!props.id))
// A Full card's names link to their Pokédex entries.
const fullLink = computed(() => {
  if (!full.value || props.to || props.noLink || !props.id) return undefined
  if (props.kind === 'moves') return pokedexMovePath(props.id)
  if (props.kind === 'items') return pokedexItemPath(props.id)
  if (props.kind === 'abilities') return pokedexAbilityPath(props.id)
  return undefined
})
const linkTo = computed(() => props.to ?? fullLink.value)
const tag = computed(() => (linkTo.value ? NuxtLink : 'span'))
const linkClass = computed(
  () =>
    fullLink.value &&
    'focus-visible:ring-ring/50 rounded-sm underline decoration-dotted decoration-1 underline-offset-2 outline-none hover:decoration-solid focus-visible:ring-3',
)
// Inline, on a phone, in a build card: the card's Details button shows every detail instead.
const plain = computed(
  () => !hasCard.value || (noHover.value && detailsStyle.value === 'inline' && props.inBuildCard),
)
// The hover card leaves out its link when the name already is one.
const hoverNoLink = computed(() => props.noLink || !!fullLink.value)
// Used only on a phone: the name itself opens the card, unless it's Type icons or a link already.
const nameOpensOnTap = computed(() => props.kind !== 'types' && !props.to)
// On a phone, a tap on what's wrapped opens the card, with no ⓘ.
const opensOnTap = computed(() => props.tapToOpen || nameOpensOnTap.value)
const sheetOpen = ref(false)
// The hover card or popover; the sheet covers the page, so nothing else can open under it.
const { open: cardOpen, keepFocus } = useOnlyOpenCard()
const cardClass =
  'bg-popover text-popover-foreground z-50 max-w-[calc(100vw-1.5rem)] rounded-lg border p-3 shadow-lg outline-none'
// Solid and offset, unlike the Full card's dotted link with a mouse, so it reads as tappable.
const nameOnTapClass =
  'focus-visible:ring-ring/50 rounded-sm text-left underline decoration-1 underline-offset-[3px] outline-none focus-visible:ring-3 active:opacity-70'
const tapTriggerClass = computed(() => [props.triggerClass, nameOpensOnTap.value && nameOnTapClass])
const infoClass =
  'text-muted-foreground focus-visible:ring-ring/50 -m-1.5 shrink-0 rounded-full p-1.5 outline-none focus-visible:ring-3'
</script>

<template>
  <component :is="tag" v-if="plain" v-bind="$attrs" :to="linkTo" :class="[triggerClass, linkClass]"
    ><slot
  /></component>

  <HoverCardRoot
    v-else-if="!noHover"
    v-model:open="cardOpen"
    :open-delay="full ? 300 : 450"
    :close-delay="120"
  >
    <HoverCardTrigger as-child>
      <!-- A link can take focus already; a plain name is made focusable for the keyboard. -->
      <component
        :is="tag"
        v-bind="$attrs"
        :to="linkTo"
        :tabindex="linkTo ? undefined : 0"
        :class="[
          triggerClass,
          linkClass,
          !linkTo &&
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
        :class="[cardClass, full ? 'w-80' : 'w-64']"
      >
        <ShortCard
          :id="id ?? undefined"
          :kind="kind"
          :types="types"
          :no-link="hoverNoLink"
          :full="full"
        />
      </HoverCardContent>
    </HoverCardPortal>
  </HoverCardRoot>

  <!-- Full card, on a phone: a bottom sheet, from a tap on the name or Type icons, or an ⓘ. -->
  <template v-else-if="full">
    <button
      v-if="opensOnTap"
      type="button"
      v-bind="$attrs"
      :class="tapTriggerClass"
      :aria-label="label"
      @click.stop="sheetOpen = true"
    >
      <slot />
    </button>
    <span v-else class="inline-flex max-w-full min-w-0 items-center gap-1">
      <component :is="tag" v-bind="$attrs" :to="linkTo" :class="[triggerClass, linkClass]"
        ><slot
      /></component>
      <button
        type="button"
        :class="infoClass"
        :aria-label="label"
        data-testid="short-card-info"
        @click.stop="sheetOpen = true"
      >
        <InfoIcon class="size-3.5" aria-hidden="true" />
      </button>
    </span>
    <Sheet v-model:open="sheetOpen">
      <SheetContent
        side="bottom"
        :aria-describedby="undefined"
        class="max-h-[80dvh] overflow-y-auto rounded-t-2xl p-5"
        data-testid="full-card-sheet"
      >
        <SheetTitle class="sr-only">{{ label }}</SheetTitle>
        <ShortCard :id="id ?? undefined" :kind="kind" :types="types" :no-link="noLink" full />
      </SheetContent>
    </Sheet>
  </template>

  <PopoverRoot v-else-if="opensOnTap" v-model:open="cardOpen">
    <PopoverTrigger v-bind="$attrs" :class="tapTriggerClass" :aria-label="label" @click.stop>
      <slot />
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        side="top"
        :side-offset="6"
        :collision-padding="12"
        :class="[cardClass, 'w-64']"
        @close-auto-focus="keepFocus"
      >
        <ShortCard :id="id ?? undefined" :kind="kind" :types="types" :no-link="noLink" />
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>

  <span v-else class="inline-flex max-w-full min-w-0 items-center gap-1">
    <component :is="tag" v-bind="$attrs" :to="linkTo" :class="triggerClass"><slot /></component>
    <PopoverRoot v-model:open="cardOpen">
      <!-- The padding makes the tap target bigger; the negative margin keeps the row's spacing. -->
      <PopoverTrigger
        :class="infoClass"
        :aria-label="label"
        data-testid="short-card-info"
        @click.stop
      >
        <InfoIcon class="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverContent
          side="top"
          :side-offset="6"
          :collision-padding="12"
          :class="[cardClass, 'w-64']"
          @close-auto-focus="keepFocus"
        >
          <ShortCard :id="id ?? undefined" :kind="kind" :types="types" :no-link="noLink" />
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </span>
</template>
