<script setup lang="ts">
import { SHAPES, SLANT_CHOICE, type Shape } from '@/lib/controls'
import {
  SelectContent,
  SelectIcon,
  SelectItem,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectViewport,
} from 'reka-ui'
import { CheckIcon, ChevronDownIcon, MonitorIcon, MoonIcon, SunIcon } from '@lucide/vue'
import { MODES, PALETTES, type Mode } from '@/lib/theme'

// `compact` narrows the mode switch and keeps it beside the color scheme, for the sidebar.
const props = defineProps<{ shape?: Shape; compact?: boolean }>()
const { palette, mode, resolvedMode, setPalette, setMode } = useTheme()
const current = computed(() => PALETTES.find((p) => p.value === palette.value) ?? PALETTES[0])
const MODE_ICONS: Record<Mode, Component> = {
  system: MonitorIcon,
  light: SunIcon,
  dark: MoonIcon,
}
// Each picker on the page needs its own radio group, or checking one would uncheck another's.
const modeGroup = useId()
</script>

<template>
  <div
    class="flex items-center gap-2"
    :class="compact ? 'flex-nowrap' : 'flex-wrap'"
    data-testid="theme-picker"
  >
    <SelectRoot :model-value="palette" @update:model-value="setPalette">
      <SelectTrigger
        aria-label="Color scheme"
        class="field-box flex h-9 items-center gap-1 px-2 text-sm"
      >
        <ThemeSwatch :palette="current.value" :mode="resolvedMode" />
        <!-- Colors only; the name is here for screen readers, and shows in the open list. -->
        <span class="sr-only">{{ current.label }}</span>
        <SelectIcon as-child>
          <ChevronDownIcon class="text-muted-foreground size-4 opacity-50" aria-hidden="true" />
        </SelectIcon>
      </SelectTrigger>
      <SelectPortal>
        <SelectContent
          position="popper"
          :side-offset="4"
          class="overlay-box z-50 max-h-(--reka-select-content-available-height) min-w-40 overflow-hidden"
        >
          <SelectViewport class="max-h-[inherit]">
            <SelectItem
              v-for="p in PALETTES"
              :key="p.value"
              :value="p.value"
              class="menu-item relative pr-9 select-none"
            >
              <ThemeSwatch :palette="p.value" :mode="resolvedMode" />
              <SelectItemText>{{ p.label }}</SelectItemText>
              <CheckIcon
                v-if="p.value === palette"
                class="absolute right-2 size-4"
                aria-hidden="true"
              />
            </SelectItem>
          </SelectViewport>
        </SelectContent>
      </SelectPortal>
    </SelectRoot>

    <!-- A three-way toggle: native radios, so the keyboard and screen readers work as expected. -->
    <div
      role="radiogroup"
      aria-label="Mode"
      class="inline-flex h-9 items-center"
      :class="compact ? 'gap-1' : 'gap-2 px-1'"
    >
      <label
        v-for="m in MODES"
        :key="m.value"
        :title="m.label"
        :class="[SLANT_CHOICE, 'h-9', compact ? 'px-2' : 'px-3', SHAPES[props.shape ?? 'slanted']]"
      >
        <input
          type="radio"
          :name="modeGroup"
          class="sr-only"
          :value="m.value"
          :checked="mode === m.value"
          @change="setMode(m.value)"
        />
        <component :is="MODE_ICONS[m.value]" class="size-4" aria-hidden="true" />
        <span class="sr-only">{{ m.label }}</span>
      </label>
    </div>
  </div>
</template>
