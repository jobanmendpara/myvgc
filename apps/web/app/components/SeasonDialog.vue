<script setup lang="ts">
import type { Season } from '@myvgc/core/schema'
import { useOnline } from '@vueuse/core'

// Adds a Season, or changes or deletes one, on the Admin page (ADR 38, DEV-433). The year it ends
// in is its id, so it is fixed once the Season exists. Its name follows from the year.
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  /** The Season to change; none to add one. */
  season?: Season
}>()

const online = useOnline()
const form = reactive({ year: '', start: '', end: '', partial: false })

const path = () => `/api/admin/seasons/${encodeURIComponent(props.season!.id)}`
const close = () => (open.value = false)
const save = useCalendarEdit(
  'Season',
  ['year', 'start', 'end'],
  () => {
    const body = {
      year: Number(form.year),
      start: form.start,
      end: form.end || null,
      partial: form.partial,
    }
    return props.season
      ? $fetch<Season>(path(), { method: 'PUT', body })
      : $fetch<Season>('/api/admin/seasons', { method: 'POST', body })
  },
  close,
)
const remove = useCalendarEdit(
  'Season',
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
    form.year = props.season?.id ?? ''
    form.start = props.season?.start ?? ''
    form.end = props.season?.end ?? ''
    form.partial = props.season?.partial ?? false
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
        <DialogTitle>{{ season ? `Edit ${season.name}` : 'Add Season' }}</DialogTitle>
        <DialogDescription>
          Changing Season dates can move Tournaments into another Season.
        </DialogDescription>
      </DialogHeader>
      <form id="season-form" class="flex flex-col gap-4" @submit.prevent="save.edit.mutate()">
        <p v-if="!online" class="text-muted-foreground text-sm">
          Online only. Connect to change the calendar.
        </p>
        <fieldset :disabled="!online || pending" class="flex flex-col gap-4">
          <div class="flex flex-col gap-2">
            <Label for="season-year">Year it ends</Label>
            <Input
              id="season-year"
              v-model="form.year"
              type="number"
              inputmode="numeric"
              min="2000"
              max="2999"
              required
              class="w-32"
              :disabled="!!season"
              :aria-invalid="save.fields.value.year ? true : undefined"
              aria-describedby="season-year-note season-year-error"
            />
            <p id="season-year-note" class="text-muted-foreground text-sm">
              {{
                season
                  ? 'Fixed once the Season is added.'
                  : 'The Season is named after it, such as “2027 Season”.'
              }}
            </p>
            <p
              v-if="save.fields.value.year"
              id="season-year-error"
              class="text-destructive text-sm"
            >
              {{ save.fields.value.year }}
            </p>
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-2">
              <Label for="season-start">Start</Label>
              <Input
                id="season-start"
                v-model="form.start"
                type="date"
                required
                :aria-invalid="save.fields.value.start ? true : undefined"
                aria-describedby="season-start-error"
              />
              <p
                v-if="save.fields.value.start"
                id="season-start-error"
                class="text-destructive text-sm"
              >
                {{ save.fields.value.start }}
              </p>
            </div>
            <div class="flex flex-col gap-2">
              <Label for="season-end"
                >End <span class="text-muted-foreground">(optional)</span></Label
              >
              <Input
                id="season-end"
                v-model="form.end"
                type="date"
                :aria-invalid="save.fields.value.end ? true : undefined"
                aria-describedby="season-end-error"
              />
              <p
                v-if="save.fields.value.end"
                id="season-end-error"
                class="text-destructive text-sm"
              >
                {{ save.fields.value.end }}
              </p>
            </div>
          </div>
          <label class="flex min-h-9 items-center gap-2 text-sm font-medium">
            <input v-model="form.partial" type="checkbox" class="check-slant" />
            Partial: only part of the Season was played in Champions
          </label>
        </fieldset>
        <Alert v-if="save.message.value || remove.message.value" variant="destructive" role="alert">
          <AlertDescription>{{ save.message.value ?? remove.message.value }}</AlertDescription>
        </Alert>
      </form>
      <DialogFooter>
        <Button
          v-if="season"
          variant="destructive"
          class="sm:mr-auto"
          :disabled="!online || pending"
          @click="confirming = true"
        >
          {{ remove.edit.isPending.value ? 'Deleting…' : 'Delete' }}
        </Button>
        <Button type="submit" form="season-form" :disabled="!online || pending">
          {{ save.edit.isPending.value ? 'Saving…' : 'Save' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  <ConfirmDeleteDialog
    v-if="season"
    v-model:open="confirming"
    :title="`Delete ${season.name}?`"
    body="Its Tournaments will no longer belong to a Season."
    @confirm="remove.edit.mutate()"
  />
</template>
