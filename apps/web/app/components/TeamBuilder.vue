<script setup lang="ts">
import {
  MAX_TEAM_SIZE,
  type ReadTeamView,
  type Regulation,
  type TeamBody,
  type TeamView,
  buildProblems,
  teamProblems,
} from '@myvgc/core/schema'
import { createReusableTemplate, useElementSize, useMediaQuery } from '@vueuse/core'
import { useMutation } from '@tanstack/vue-query'
import { fieldErrorsOf, saveFailureMessage } from '@/lib/api'
import { teamPath } from '@/lib/paths'
import {
  blankBuild,
  draftErrors,
  parseDraft,
  draftToBody,
  newTeamDraft,
  readTeamToDraft,
  teamToDraft,
} from '@/lib/team-form'

/**
 * The one form that creates and edits a Team. `save` keeps it (through the outbox, so it works
 * with no signal too) and gives the ID of the Team to open, or nothing when the server refused it
 * again; this form does the rest.
 */
const props = defineProps<{
  initial?: TeamView
  /**
   * A draft read from a file (ADR 24), to review before it's saved. One read from a Tournament's
   * Teamsheet carries that Tournament's Regulation, which the form starts on and keeps.
   */
  read?: ReadTeamView & { regulation?: Regulation }
  save: (body: TeamBody) => Promise<string | undefined>
  cancelTo: string
  /** What the save button says. */
  saveLabel?: string
  /** Where to go once saved, in place of the new Team's page. */
  savedTo?: string
  /** What the server said about each field of a change it refused, shown until it is sent again. */
  serverErrors?: Record<string, string>
}>()

// A new Team starts in the current Regulation.
const current = useCurrentRegulation()
const draft = reactive(
  props.initial
    ? teamToDraft(props.initial)
    : props.read
      ? readTeamToDraft(props.read, props.read.regulation ?? current.value)
      : newTeamDraft(current.value),
)
// A draft read from a file isn't saved anywhere yet, so leaving it always asks.
const savedBody = ref(props.read ? '' : JSON.stringify(draftToBody(draft)))
if (!props.initial && !props.read?.regulation)
  followCurrentRegulation(draft, current, (regulation) => {
    // Moving along with the calendar isn't an edit of the User's.
    if (savedBody.value)
      savedBody.value = JSON.stringify({ ...JSON.parse(savedBody.value), regulation })
  })
const flagged = computed(() => draft.pokemon.some((build) => build.readFlags.length > 0))

// The build open in the editor, followed by its key so it stays open when slots move.
const editingKey = ref<number | null>(null)
const editing = computed(() => {
  const index = draft.pokemon.findIndex((build) => build.key === editingKey.value)
  return index === -1 ? null : index
})
const edit = (index: number) => (editingKey.value = draft.pokemon[index]?.key ?? null)
const editorOpen = computed({
  get: () => editing.value !== null,
  set: (open) => {
    if (!open) editingKey.value = null
  },
})

function add() {
  draft.pokemon.push(blankBuild())
  edit(draft.pokemon.length - 1)
}

// From the Slot rail or Slot strip. Removing the open build moves the editor to the one that
// takes its place, so the User stays in the editor while any are left.
function removeSlot(index: number) {
  const open = editing.value === index
  draft.pokemon.splice(index, 1)
  if (open) edit(Math.min(index, draft.pokemon.length - 1))
}

// On a wide screen the build opens in columns beside the Team form, with the species' Pokédex
// entry, rather than in a sheet (DEV-302); the list column steps aside meanwhile. From 1280 px the
// entry has a column of its own; below that it folds into the top of the editor, except under the
// Slot strip, where the folded entry sits beside the 28 rem editor (MYVGC-655).
const wide = useWideLayout()
// PROTOTYPE (MYVGC-966): the sidebar takes 240px, so the entry column needs that much more.
const { desktop } = useDesktopShell()
const roomAlone = useMediaQuery('(min-width: 1280px)')
const roomBesideSidebar = useMediaQuery('(min-width: 1520px)')
const roomForEntryColumn = computed(() =>
  desktop.value ? roomBesideSidebar.value : roomAlone.value,
)
const docked = computed(() => wide.value && editing.value !== null)
const wholeWidth = useWholeWidth()
watchEffect(() => (wholeWidth.value = docked.value))
onUnmounted(() => (wholeWidth.value = false))
const editingSpecies = computed(() =>
  editing.value === null ? null : (draft.pokemon[editing.value]?.species ?? null),
)
/**
 * Classes for the editor and entry columns: bordered, in view, each scrolling on its own. 100cqh is
 * the height inside the pane's padding (see ListDetail), whatever the header's height.
 */
const COLUMN = 'sticky top-0 max-h-[100cqh] overflow-y-auto rounded-lg border p-4'

// The Editor layout (DEV-304), a Device setting picked in Display options: the Team form beside
// the columns (Whole form), or in its place the slots, down the side (Slot rail) or across the top
// (Slot strip). Each class string is whole, so Tailwind finds it.
const { layout: editorLayout } = useEditorLayout()
const rail = computed(() => docked.value && editorLayout.value === 'slot-rail')
const strip = computed(() => docked.value && editorLayout.value === 'slot-strip')
const GRIDS = {
  'whole-form': ['grid-cols-[minmax(0,1fr)_26rem]', 'grid-cols-[minmax(0,1fr)_26rem_20rem]'],
  'slot-rail': ['grid-cols-[12rem_minmax(0,1fr)]', 'grid-cols-[12rem_28rem_minmax(0,1fr)]'],
  'slot-strip': ['grid-cols-[28rem_minmax(0,1fr)]', 'grid-cols-[28rem_minmax(0,1fr)]'],
} as const
const grid = computed(() =>
  docked.value
    ? ['grid items-start gap-5', GRIDS[editorLayout.value][roomForEntryColumn.value ? 1 : 0]]
    : '',
)
const entryBeside = computed(() => roomForEntryColumn.value || strip.value)
// The folded entry is written once, for its two places.
const [DefineFoldedEntry, FoldedEntry] = createReusableTemplate()
// Under the Slot strip, the columns stick below it rather than slide under it.
const stripBox = useTemplateRef('strip-box')
const { height: stripHeight } = useElementSize(stripBox, undefined, { box: 'border-box' })
const GAP = 20
const columnStyle = computed(() => {
  if (!strip.value) return undefined
  const below = stripHeight.value + GAP
  return { top: `${below}px`, maxHeight: `calc(100cqh - ${below}px)` }
})

function reorder(from: number, to: number) {
  if (to < 0 || to >= draft.pokemon.length || from === to) return
  draft.pokemon.splice(to, 0, ...draft.pokemon.splice(from, 1))
}

// Dragging a slot onto another, with a mouse or trackpad.
const finePointer = useMediaQuery('(pointer: fine)')
const dragging = ref<number | null>(null)
function startDrag(event: DragEvent, index: number) {
  dragging.value = index
  // Firefox only starts a drag that carries data.
  event.dataTransfer?.setData('text/plain', String(index))
}
function drop(to: number) {
  if (dragging.value !== null) reorder(dragging.value, to)
  dragging.value = null
}

// Warnings only: nothing here stops a save (ADR 18). With no signal the server can't judge the
// Team, so it is checked when it is sent (ADR 17).
const { legality, checkedOnSync } = useTeamLegality(draft)
const problemsOf = (index: number) => (legality.value ? buildProblems(legality.value, index) : [])

const saved = ref(false)
const save = useMutation({
  mutationFn: props.save,
  // Runs with no signal too, as the outbox keeps the change (ADR 17).
  networkMode: 'always',
  onSuccess: async (id) => {
    // Refused again: the form shows the server's new message.
    if (!id) return
    saved.value = true
    useImportWarnings(id).value = []
    await navigateTo(props.savedTo ?? teamPath(id))
  },
})

const attempted = ref(false)
const localErrors = computed(() => draftErrors(draft))
// Stat Points and moves say what's wrong as soon as it's wrong; a field left empty waits for Save.
const errors = computed<Record<string, string>>(() => ({
  ...(attempted.value
    ? localErrors.value
    : Object.fromEntries(
        Object.entries(localErrors.value).filter(([field]) => /\.(statPoints|moves)/.test(field)),
      )),
  ...(save.error.value ? fieldErrorsOf(save.error.value) : props.serverErrors),
}))
const slotError = (index: number) =>
  Object.entries(errors.value).find(
    ([field]) => field === `pokemon.${index}` || field.startsWith(`pokemon.${index}.`),
  )?.[1]
const failure = computed(() =>
  save.error.value && !fieldErrorsOf(save.error.value)
    ? saveFailureMessage(save.error.value, 'Team')
    : '',
)
const blocked = computed(() => attempted.value && Object.keys(localErrors.value).length > 0)

// What the API said was about the form as it was sent.
watch(draft, () => {
  if (save.error.value) save.reset()
})

function submit() {
  attempted.value = true
  const body = parseDraft(draft)
  if (body.success) save.mutate(body.data)
}

// Leaving with unsaved edits asks first. In the sheet the editor is a step inside this page, so
// the back button closes it rather than leaving; the columns are part of the page, so leaving
// goes straight to that question.
const dirty = computed(() => !saved.value && JSON.stringify(draftToBody(draft)) !== savedBody.value)

onBeforeRouteLeave(() => {
  if (editing.value === null || docked.value) return true
  editingKey.value = null
  return false
})
const { DiscardDialog } = useDiscardGuard(dirty, 'this Team')
</script>

<template>
  <DefineFoldedEntry>
    <details class="rounded-lg border p-3" data-testid="folded-entry">
      <summary class="cursor-pointer text-sm font-medium">Pokédex entry</summary>
      <BuildSpeciesEntry :species="editingSpecies" class="pt-3" />
    </details>
  </DefineFoldedEntry>

  <form :class="grid" novalidate @submit.prevent="submit">
    <div
      v-if="strip"
      ref="strip-box"
      class="bg-background sticky top-0 z-10 col-span-full border-b pb-3"
    >
      <EditorSlotNav
        layout="strip"
        :builds="draft.pokemon"
        :editing="editing!"
        :team-name="draft.name"
        @edit="edit"
        @add="add"
        @back="editingKey = null"
        @remove="removeSlot"
        @reorder="reorder"
      />
    </div>
    <div v-if="rail" class="sticky top-0 max-h-[100cqh] overflow-y-auto">
      <EditorSlotNav
        layout="rail"
        :builds="draft.pokemon"
        :editing="editing!"
        :team-name="draft.name"
        @edit="edit"
        @add="add"
        @back="editingKey = null"
        @remove="removeSlot"
        @reorder="reorder"
      />
    </div>
    <!-- Hidden, not removed, under the slots, so the form keeps its state. -->
    <div v-show="!rail && !strip" class="flex min-w-0 flex-col gap-5">
      <TeamFieldsSection v-model:fields="draft" :errors="errors">
        <section class="flex flex-col gap-2" aria-labelledby="slots-title">
          <h2 id="slots-title" class="text-sm leading-none font-medium">Pokémon</h2>
          <Alert v-if="flagged || draft.readFlags.length" data-testid="read-flags-note">
            <AlertDescription>
              <ul
                v-if="draft.readFlags.length"
                class="list-disc pl-5"
                data-testid="team-read-flags"
              >
                <li v-for="flag in draft.readFlags" :key="flag">{{ flag }}</li>
              </ul>
              <p v-if="flagged">
                MyVGC wasn't sure of everything on the file. Check the Pokémon marked below before
                saving.
              </p>
            </AlertDescription>
          </Alert>
          <ol class="flex flex-col gap-2" data-testid="build-slots">
            <BuildSlot
              v-for="(build, index) in draft.pokemon"
              :key="build.key"
              :build="build"
              :index="index"
              :count="draft.pokemon.length"
              :error="slotError(index)"
              :problems="problemsOf(index)"
              :flags="build.readFlags"
              :active="docked && editing === index"
              :draggable="finePointer"
              @dragstart="startDrag($event, index)"
              @dragend="dragging = null"
              @dragover.prevent
              @drop.prevent="drop(index)"
              @edit="edit(index)"
              @remove="draft.pokemon.splice(index, 1)"
              @reorder="(to: number) => reorder(index, to)"
            />
            <li
              v-for="empty in MAX_TEAM_SIZE - draft.pokemon.length"
              :key="`empty-${empty}`"
              data-testid="empty-slot"
            >
              <button
                type="button"
                class="text-muted-foreground hover:bg-muted focus-visible:ring-ring/50 min-h-14 w-full rounded-lg border border-dashed px-4 text-left text-sm outline-none focus-visible:ring-3"
                @click="add"
              >
                Add a Pokémon
              </button>
            </li>
          </ol>
          <p v-if="errors.pokemon" class="text-destructive text-sm">{{ errors.pokemon }}</p>
          <LegalityWarnings
            v-if="legality && teamProblems(legality).length"
            :problems="teamProblems(legality)"
            data-testid="team-problems"
          />
        </section>
      </TeamFieldsSection>

      <Alert v-if="blocked" variant="destructive" role="alert">
        <AlertDescription>Fix the problems marked above. Nothing was saved.</AlertDescription>
      </Alert>
      <Alert v-else-if="failure" variant="destructive" role="alert">
        <AlertDescription>{{ failure }}</AlertDescription>
      </Alert>

      <p class="text-sm empty:hidden sm:text-right" role="status" data-testid="legality-note">
        <template v-if="legality?.status === 'illegal'"
          >This Team isn't legal in {{ legality.regulation }}.</template
        >
        <template v-else-if="legality?.status === 'unchecked'"
          >MyVGC has no rules for {{ legality.regulation }}, so this Team isn't checked.</template
        >
        <template v-else-if="checkedOnSync"
          >No signal. This Team will be checked when it syncs.</template
        >
      </p>

      <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button as-child variant="outline" size="lg"
          ><NuxtLink :to="props.cancelTo">Cancel</NuxtLink></Button
        >
        <Button type="submit" size="lg" :disabled="save.isPending.value">
          {{ save.isPending.value ? 'Saving…' : (saveLabel ?? 'Save Team') }}
        </Button>
      </div>
    </div>

    <template v-if="editing !== null">
      <BuildEditor
        v-model:open="editorOpen"
        v-model:build="draft.pokemon[editing]!"
        :layout="docked ? 'column' : 'sheet'"
        :class="docked ? COLUMN : undefined"
        :style="columnStyle"
        :index="editing"
        :errors="errors"
        :problems="problemsOf(editing)"
      >
        <FoldedEntry v-if="docked && !entryBeside" />
      </BuildEditor>
      <aside
        v-if="docked && entryBeside"
        :class="roomForEntryColumn ? COLUMN : 'sticky top-0 max-h-[100cqh] overflow-y-auto'"
        :style="columnStyle"
        aria-label="Pokédex entry"
      >
        <BuildSpeciesEntry v-if="roomForEntryColumn" :species="editingSpecies" />
        <FoldedEntry v-else />
      </aside>
    </template>

    <DiscardDialog />
  </form>
</template>
