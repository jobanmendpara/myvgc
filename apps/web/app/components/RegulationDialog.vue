<script setup lang="ts">
import type { CalendarRegulation } from '@myvgc/core/schema'
import { useOnline } from '@vueuse/core'

// Adds a Regulation, or changes or deletes one, on the Admin page (ADR 38, DEV-433). A rename
// carries over to every Team and Tournament in it; a Regulation in use can't be deleted, and the
// API says how many use it.
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  /** The Regulation to change; none to add one. */
  regulation?: CalendarRegulation
}>()

const online = useOnline()
const form = reactive({ name: '', start: '', end: '' })

const path = () => `/api/admin/regulations/${encodeURIComponent(props.regulation!.regulation)}`
const close = () => (open.value = false)
const save = useCalendarEdit(
  'Regulation',
  ['name', 'start', 'end'],
  () => {
    const body = { name: form.name, start: form.start, end: form.end || null }
    return props.regulation
      ? $fetch<CalendarRegulation>(path(), { method: 'PUT', body })
      : $fetch<CalendarRegulation>('/api/admin/regulations', { method: 'POST', body })
  },
  close,
)
const remove = useCalendarEdit(
  'Regulation',
  [],
  () => $fetch<unknown>(path(), { method: 'DELETE' }),
  close,
)
const confirming = ref(false)
const pending = computed(() => save.edit.isPending.value || remove.edit.isPending.value)

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    form.name = props.regulation?.regulation ?? ''
    form.start = props.regulation?.start ?? ''
    form.end = props.regulation?.end ?? ''
    confirming.value = false
    save.edit.reset()
    remove.edit.reset()
  },
  { immediate: true },
)
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{
          regulation ? `Edit ${regulation.regulation}` : 'Add Regulation'
        }}</DialogTitle>
        <DialogDescription>
          Leave the end blank until it is announced: the Regulation then runs until the next one
          starts.
        </DialogDescription>
      </DialogHeader>
      <form id="regulation-form" class="flex flex-col gap-4" @submit.prevent="save.edit.mutate()">
        <p v-if="!online" class="text-muted-foreground text-sm">
          Online only. Connect to change the calendar.
        </p>
        <fieldset :disabled="!online || pending" class="flex flex-col gap-4">
          <div class="flex flex-col gap-2">
            <Label for="regulation-name">Name</Label>
            <Input
              id="regulation-name"
              v-model="form.name"
              required
              autocapitalize="characters"
              spellcheck="false"
              :aria-invalid="save.fields.value.name ? true : undefined"
              aria-describedby="regulation-name-error"
            />
            <p
              v-if="save.fields.value.name"
              id="regulation-name-error"
              class="text-destructive text-sm"
            >
              {{ save.fields.value.name }}
            </p>
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-2">
              <Label for="regulation-start">Start</Label>
              <Input
                id="regulation-start"
                v-model="form.start"
                type="date"
                required
                :aria-invalid="save.fields.value.start ? true : undefined"
                aria-describedby="regulation-start-error"
              />
              <p
                v-if="save.fields.value.start"
                id="regulation-start-error"
                class="text-destructive text-sm"
              >
                {{ save.fields.value.start }}
              </p>
            </div>
            <div class="flex flex-col gap-2">
              <Label for="regulation-end"
                >End <span class="text-muted-foreground">(optional)</span></Label
              >
              <Input
                id="regulation-end"
                v-model="form.end"
                type="date"
                :aria-invalid="save.fields.value.end ? true : undefined"
                aria-describedby="regulation-end-error"
              />
              <p
                v-if="save.fields.value.end"
                id="regulation-end-error"
                class="text-destructive text-sm"
              >
                {{ save.fields.value.end }}
              </p>
            </div>
          </div>
        </fieldset>
        <Alert v-if="save.message.value || remove.message.value" variant="destructive" role="alert">
          <AlertDescription>{{ save.message.value ?? remove.message.value }}</AlertDescription>
        </Alert>
      </form>
      <DialogFooter>
        <Button
          v-if="regulation"
          variant="destructive"
          class="sm:mr-auto"
          :disabled="!online || pending"
          @click="confirming = true"
        >
          {{ remove.edit.isPending.value ? 'Deleting…' : 'Delete' }}
        </Button>
        <Button type="submit" form="regulation-form" :disabled="!online || pending">
          {{ save.edit.isPending.value ? 'Saving…' : 'Save' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  <ConfirmDeleteDialog
    v-if="regulation"
    v-model:open="confirming"
    :title="`Delete ${regulation.regulation}?`"
    @confirm="remove.edit.mutate()"
  />
</template>
