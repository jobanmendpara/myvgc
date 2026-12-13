<script setup lang="ts">
// PROTOTYPE (#855), throwaway: "Three placements of the Release version on the existing /settings
// route, switchable via `?variant=A|B|C`." Data is stubbed: `?stub=unreleased` shows the untagged
// build (version null), anything else shows 0.3.8. `?bar=0` hides the switcher for screenshots.
// The real API route does not exist yet, so nothing here fetches. The one hook in the real page is
// a single <PrototypeReleaseVersion /> line in settings.vue; each variant teleports its markup
// into the page, so the real footer, menu and Account section stay untouched.
import { versionLabel } from '@/lib/admin-game-data'

const VARIANTS = [
  { key: 'A', name: 'Footer line' },
  { key: 'B', name: 'Under the menu' },
  { key: 'C', name: 'Account row' },
] as const

const route = useRoute()
const router = useRouter()

const variant = computed(() => {
  const asked = route.query.variant
  return VARIANTS.find((v) => v.key === asked)?.key ?? 'A'
})
const showBar = computed(() => route.query.bar !== '0')

// Stub for what `GET /api/health` will return as `version` (bare number, or null when untagged).
const version = computed<string | null>(() => (route.query.stub === 'unreleased' ? null : '0.3.8'))
const label = computed(() => versionLabel(version.value))

// Where each variant lands, found in the real page by selector, with a host element made there.
const host = ref<HTMLElement | null>(null)
function placeHost() {
  host.value?.remove()
  host.value = null
  const el = document.createElement('div')
  if (variant.value === 'A') {
    const footer = document.querySelector('footer')
    if (!footer) return
    footer.append(el)
  } else if (variant.value === 'B') {
    const nav = document.querySelector('nav[aria-label="Settings sections"]')
    if (!nav) return
    nav.append(el)
  } else {
    const email = document.querySelector('[data-testid="settings-email"]')?.parentElement
    if (!email) return
    email.after(el)
  }
  host.value = el
}
onMounted(placeHost)
watch(variant, async () => {
  await nextTick()
  placeHost()
})
onBeforeUnmount(() => host.value?.remove())

function go(step: number) {
  const i = VARIANTS.findIndex((v) => v.key === variant.value)
  const next = VARIANTS[(i + step + VARIANTS.length) % VARIANTS.length]!.key
  router.replace({ query: { ...route.query, variant: next } })
}
function onKey(event: KeyboardEvent) {
  const t = event.target as HTMLElement | null
  if (t && (t.closest('input, textarea, select') || t.isContentEditable)) return
  if (event.key === 'ArrowLeft') go(-1)
  if (event.key === 'ArrowRight') go(1)
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport v-if="host" :to="host">
    <!-- A: a third line in the existing footer, in the footer's own type, after the credits. -->
    <p v-if="variant === 'A'" class="mt-1 tabular-nums" data-testid="prototype-version">
      MyVGC <span :class="version ? '' : 'italic'">{{ label }}</span>
    </p>

    <!-- B: a caption at the foot of the section menu. On md and up the menu is sticky, so the
         version stays in view in every section; on a phone it sits right-aligned under the tab row. -->
    <p
      v-else-if="variant === 'B'"
      class="text-muted-foreground mt-2 text-right text-xs tabular-nums md:mt-6 md:px-3 md:text-left"
      data-testid="prototype-version"
    >
      MyVGC <span :class="version ? '' : 'italic'">{{ label }}</span>
    </p>

    <!-- C: a labelled row in Account, set like the Email row above it. Only shows in Account. -->
    <div v-else class="flex flex-col gap-1" data-testid="prototype-version">
      <p class="text-sm font-medium">Version</p>
      <p class="text-muted-foreground text-sm" :class="version ? 'tabular-nums' : ''">
        {{ label }}
      </p>
    </div>
  </Teleport>

  <div
    v-if="showBar"
    class="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-3 rounded-full bg-neutral-900 px-3 py-1.5 text-sm text-white shadow-lg"
    role="group"
    aria-label="Prototype variants"
  >
    <button type="button" class="px-2" aria-label="Previous variant" @click="go(-1)">←</button>
    <span class="whitespace-nowrap">{{ variant }} ({{ VARIANTS.find((v) => v.key === variant)?.name }})</span>
    <button type="button" class="px-2" aria-label="Next variant" @click="go(1)">→</button>
  </div>
</template>
