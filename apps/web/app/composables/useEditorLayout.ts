import { type EditorLayout, EDITOR_LAYOUT_KEY, parseEditorLayout } from '@/lib/editor-layout'
import { readStored, writeStored } from '@/lib/storage'

/**
 * The Team builder's Editor layout, a Device setting (DEV-304), and the way to change it. Shared
 * by the Display options dialog and the open Team builder, so a change relays out the open editor
 * at once.
 */
export function useEditorLayout() {
  const layout = useState<EditorLayout>('editor-layout', () =>
    parseEditorLayout(readStored(EDITOR_LAYOUT_KEY)),
  )

  function setLayout(value: EditorLayout) {
    layout.value = value
    writeStored(EDITOR_LAYOUT_KEY, value)
  }

  return { layout: readonly(layout), setLayout }
}
