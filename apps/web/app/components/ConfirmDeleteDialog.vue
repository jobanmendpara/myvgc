<script setup lang="ts">
// Asks before an Admin deletes a Regulation or Season from the calendar (DEV-462). Cancel closes
// only this question, so the Dialog behind it stays open; Confirm sends the delete.
const open = defineModel<boolean>('open', { required: true })
defineProps<{
  title: string
  /** One line on what else the delete changes, if anything. */
  body?: string
}>()
const emit = defineEmits<{ confirm: [] }>()

function confirm() {
  open.value = false
  emit('confirm')
}
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ title }}</AlertDialogTitle>
        <AlertDialogDescription>{{ body ?? 'This can’t be undone.' }}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <Button variant="destructive" @click="confirm">Delete</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
