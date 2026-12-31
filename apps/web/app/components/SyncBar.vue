<script setup lang="ts">
import { loginPath } from '@/lib/paths'
import {
  CheckIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CircleAlertIcon,
  ClockIcon,
  CloudOffIcon,
  LockIcon,
  RefreshCwIcon,
} from '@lucide/vue'
import { type SyncBar, syncBarText } from '@/lib/outbox-view'

// The bar pinned above the bottom of the screen while changes wait on this device (DEV-167,
// option B of DEV-162). Amber while they wait or are sent, red for a refused change or a
// session that ended, green for a moment once they have all gone. Tapping it opens the list of
// changes; when the session ended, it goes to the login page.
const props = defineProps<{ bar: SyncBar; online: boolean }>()
const sheet = useChangesSheet()
const text = computed(() => syncBarText(props.bar))
const icon = computed(() => {
  switch (props.bar.kind) {
    case 'login':
      return LockIcon
    case 'rejected':
      return CircleAlertIcon
    case 'sending':
      return RefreshCwIcon
    case 'sent':
      return CheckIcon
    default:
      return props.online ? ClockIcon : CloudOffIcon
  }
})
const tone = computed(() =>
  props.bar.kind === 'sent'
    ? 'done'
    : props.bar.kind === 'rejected' || props.bar.kind === 'login'
      ? 'error'
      : 'waiting',
)
const element = computed(() =>
  props.bar.kind === 'sent'
    ? 'div'
    : props.bar.kind === 'login'
      ? resolveComponent('NuxtLink')
      : 'button',
)
const attributes = computed(() =>
  props.bar.kind === 'sent'
    ? { role: 'status' }
    : props.bar.kind === 'login'
      ? { to: loginPath }
      : { type: 'button', 'aria-haspopup': 'dialog', onClick: () => (sheet.value = true) },
)
</script>

<template>
  <div
    class="pointer-events-none fixed right-0 bottom-0 left-(--app-sidebar-width,0px) z-40 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
  >
    <component
      :is="element"
      v-bind="attributes"
      class="message-box focus-visible:ring-ring/50 pointer-events-auto mx-auto w-full max-w-md items-center text-left shadow-lg outline-none focus-visible:ring-3"
      :data-kind="bar.kind"
      data-testid="sync-bar"
    >
      <span class="message-cell self-stretch" :data-tone="tone">
        <component
          :is="icon"
          class="size-5"
          :class="{ 'animate-spin motion-reduce:animate-none': bar.kind === 'sending' }"
          aria-hidden="true"
        />
      </span>
      <span class="flex min-w-0 flex-1 flex-col px-3 py-2 text-xs">
        <strong class="message-title">{{ text.title }}</strong>
        <span v-if="text.detail" class="text-muted-foreground">{{ text.detail }}</span>
      </span>
      <ChevronUpIcon
        v-if="bar.kind !== 'sent' && bar.kind !== 'login'"
        class="text-muted-foreground mr-3 size-4 shrink-0"
        aria-hidden="true"
      />
      <ChevronRightIcon
        v-if="bar.kind === 'login'"
        class="text-muted-foreground mr-3 size-4 shrink-0"
        aria-hidden="true"
      />
    </component>
  </div>
</template>
